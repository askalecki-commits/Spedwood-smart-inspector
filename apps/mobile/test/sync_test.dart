import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:spedwood_inspector/data/local_store.dart';
import 'package:spedwood_inspector/data/remote_api.dart';
import 'package:spedwood_inspector/data/sync_engine.dart';
import 'package:spedwood_inspector/domain/models.dart';

/// Fake server with the same idempotency semantics as public.sync_walk.
class FakeApi implements RemoteApi {
  FakeApi(this.bundle);
  final Map<String, dynamic> bundle;
  final accepted = <String, Map<String, Object?>>{}; // client_uuid -> result
  final uploads = <String>[];
  final calls = <Map<String, Object?>>[];
  bool offline = false;
  String? finishedStatus;

  @override
  Future<Map<String, dynamic>> fetchBundle(String orgId, {int hoursAhead = 24}) async {
    if (offline) throw const SocketException('offline');
    return bundle;
  }

  @override
  Future<String> uploadPhoto(String localPath, String storagePath) async {
    if (offline) throw const SocketException('offline');
    uploads.add(storagePath);
    return storagePath;
  }

  @override
  Future<Map<String, dynamic>> syncWalk(Map<String, Object?> p) async {
    if (offline) throw const SocketException('offline');
    calls.add(p);
    final acc = <String>[];
    final rej = <Map<String, String>>[];
    for (final r in (p['results'] as List).cast<Map<String, Object?>>()) {
      final id = r['client_uuid'] as String;
      if (accepted.containsKey(id)) { acc.add(id); continue; }
      final dup = accepted.values.any((x) => x['control_point_id'] == r['control_point_id']);
      if (dup) { rej.add({'client_uuid': id, 'reason': 'point_already_recorded'}); continue; }
      if ((r['photo_paths'] as List).any((x) => !(x as String).startsWith('org/'))) { rej.add({'client_uuid': id, 'reason': 'invalid_photo_path'}); continue; }
      accepted[id] = r;
      acc.add(id);
    }
    if (p['finish'] == true) finishedStatus = 'completed';
    return {'accepted': acc, 'rejected': rej, 'walk_status': finishedStatus ?? 'in_progress'};
  }
}

void main() {
  sqfliteFfiInit();
  late LocalStore store;
  late FakeApi api;
  late SyncEngine engine;
  final bundleJson = jsonDecode(File('test/fixtures/bundle.json').readAsStringSync()) as Map<String, dynamic>;
  final bundle = Bundle.fromJson(bundleJson);
  final walk = bundle.walks.first;

  setUp(() async {
    final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath,
        options: OpenDatabaseOptions(version: LocalStore.schemaVersion, onCreate: LocalStore.createSchema, singleInstance: false));
    store = LocalStore(db);
    api = FakeApi(bundleJson);
    engine = SyncEngine(store: store, api: api, deviceId: 'dev1', platform: 'android', appVersion: 'test');
  });

  PointResult result(int i, {List<String> photos = const []}) {
    final now = DateTime.now();
    final cpId = walk.points[i].controlPointId;
    return PointResult(clientUuid: newUuid(), walkId: walk.id, controlPointId: cpId, status: PointStatus.ok, answers: const {'a': 1},
        qrToken: bundle.controlPoints[cpId]!.qrTokens.first, scannedAt: now, startedAt: now, finishedAt: now, localPhotos: photos);
  }

  test('bundle is cached for offline use', () async {
    await engine.refreshBundle('org');
    final cached = await store.loadBundle();
    expect(cached!.walks.first.id, walk.id);
  });

  test('results saved offline are uploaded later, photos first, exactly once', () async {
    api.offline = true;
    await store.saveResult(result(0, photos: ['/tmp/a.jpg']));
    await store.saveResult(result(1));
    final r1 = await engine.push('org');
    expect(r1.ok, isFalse);
    expect(await store.pendingCount(), 2);

    api.offline = false;
    final r2 = await engine.push('org');
    expect(r2.ok, isTrue);
    expect(r2.accepted, 2);
    expect(api.uploads.single, startsWith('org/walks/${walk.id}/'));
    expect(api.accepted.values.firstWhere((r) => (r['photo_paths'] as List).isNotEmpty)['photo_paths'], [api.uploads.single]);
    expect(await store.pendingCount(), 0);

    // nothing left to send: no further calls
    final before = api.calls.length;
    await engine.push('org');
    expect(api.calls.length, before);
  });

  test('lost response: resending the same client_uuid does not duplicate', () async {
    final r = result(0);
    await store.saveResult(r);
    await engine.push('org');
    // simulate the device never receiving the response
    await store.db.update('outbox', {'state': 'pending'});
    await engine.push('org');
    expect(api.accepted.length, 1);
    expect((await store.results(state: OutboxState.accepted)).length, 1);
  });

  test('second check of the same point replaces a pending one but never an accepted one', () async {
    await store.saveResult(result(0));
    final again = result(0);
    expect(await store.saveResult(again), isTrue);
    expect((await store.results()).length, 1);
    await engine.push('org');
    expect(await store.saveResult(result(0)), isFalse);
  });

  test('server rejections are stored with reason', () async {
    api.accepted['x'] = {'control_point_id': walk.points[0].controlPointId};
    await store.saveResult(result(0));
    final rep = await engine.push('org');
    expect(rep.rejected.values.single, 'point_already_recorded');
    final rejected = await store.results(state: OutboxState.rejected);
    expect(rejected.single.reason, 'point_already_recorded');
  });

  test('finishing a walk is queued and confirmed by the server', () async {
    await store.saveResult(result(0));
    await store.requestFinish(walk.id, DateTime.now());
    api.offline = true;
    await engine.push('org');
    expect(await store.pendingCount(), 2);
    api.offline = false;
    await engine.push('org');
    expect(api.calls.last['finish'], isTrue);
    expect((await store.walkState(walk.id))!['server_status'], 'completed');
    expect(await store.pendingCount(), 0);
  });
}
