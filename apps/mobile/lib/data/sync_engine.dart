/// Offline-first synchronisation. Results are stored locally first (outbox) and uploaded
/// when a connection is available. Each result carries a client UUID, so retries after a
/// lost response never create duplicates (server-side idempotency in public.sync_walk).
library;

import 'package:path/path.dart' as p;

import '../domain/models.dart';
import 'local_store.dart';
import 'remote_api.dart';

class SyncReport {
  SyncReport({this.accepted = 0, this.rejected = const {}, this.error});
  final int accepted;
  /// client_uuid -> reason code
  final Map<String, String> rejected;
  final Object? error;
  bool get ok => error == null;
}

class SyncEngine {
  SyncEngine({required this.store, required this.api, required this.deviceId, required this.platform, required this.appVersion});
  final LocalStore store;
  final RemoteApi api;
  final String deviceId;
  final String platform;
  final String appVersion;

  bool _running = false;

  /// Downloads the current walk bundle (walks + control points + checklists + QR tokens).
  Future<Bundle> refreshBundle(String orgId) async {
    final json = await api.fetchBundle(orgId);
    await store.saveBundle(json);
    await store.put('last_bundle_at', DateTime.now().toUtc().toIso8601String());
    return Bundle.fromJson(json);
  }

  /// Uploads photos and pending results for every walk with outstanding work.
  Future<SyncReport> push(String orgId) async {
    if (_running) return SyncReport();
    _running = true;
    var accepted = 0;
    final rejected = <String, String>{};
    try {
      for (final walkId in await store.walksToSync()) {
        final pending = (await store.results(walkId: walkId, state: OutboxState.pending)).map((e) => e.result).toList();
        final ready = <PointResult>[];
        for (var r in pending) {
          if (r.localPhotos.isNotEmpty) {
            final uploaded = [...r.photoPaths];
            for (final local in r.localPhotos) {
              final ext = p.extension(local).isEmpty ? '.jpg' : p.extension(local).toLowerCase();
              final path = '$orgId/walks/$walkId/${r.clientUuid}-${uploaded.length}$ext';
              uploaded.add(await api.uploadPhoto(local, path));
            }
            r = r.copyWith(localPhotos: const [], photoPaths: uploaded);
            await store.updatePayload(r);
          }
          ready.add(r);
        }
        final ws = await store.walkState(walkId);
        final finish = (ws?['finish_requested'] as int? ?? 0) == 1;
        final res = await api.syncWalk({
          'walk_id': walkId,
          'device_id': deviceId,
          'platform': platform,
          'app_version': appVersion,
          'pending_items': await store.pendingCount(),
          'results': [for (final r in ready) r.toServerJson()],
          'finish': finish,
          if (finish) 'completed_at': ws?['finished_at'],
        });
        final acc = ((res['accepted'] as List?) ?? const []).map((e) => e.toString()).toList();
        final rej = {
          for (final e in (res['rejected'] as List?) ?? const [])
            (e as Map)['client_uuid'].toString(): e['reason'].toString(),
        };
        await store.markAccepted(acc);
        await store.markRejected(rej);
        accepted += acc.length;
        rejected.addAll(rej);
        if (finish && res['walk_status'] is String) {
          final st = res['walk_status'] as String;
          if (st == 'completed' || st == 'incomplete') await store.setServerStatus(walkId, st);
        }
      }
      await store.put('last_push_at', DateTime.now().toUtc().toIso8601String());
      return SyncReport(accepted: accepted, rejected: rejected);
    } catch (e) {
      return SyncReport(accepted: accepted, rejected: rejected, error: e);
    } finally {
      _running = false;
    }
  }
}
