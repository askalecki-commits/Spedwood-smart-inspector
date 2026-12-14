/// Runs the real mobile sync code (SupabaseRemoteApi + SyncEngine + LocalStore) against a
/// LOCAL Supabase stack with demo data and demo users. Skipped unless SSI_LIVE=1.
///
///   SSI_LIVE=1 SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=... DEMO_PASSWORD=... \
///   flutter test test/live
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:spedwood_inspector/data/local_store.dart';
import 'package:spedwood_inspector/data/remote_api.dart';
import 'package:spedwood_inspector/data/sync_engine.dart';
import 'package:spedwood_inspector/domain/models.dart';
import 'package:spedwood_inspector/domain/rules.dart';

const org = '5e0d0000-0000-4000-8000-000000000001';

void main() {
  final env = Platform.environment;
  final live = env['SSI_LIVE'] == '1';

  test('mobile sync against live local stack', () async {
    sqfliteFfiInit();
    final url = env['SUPABASE_URL'] ?? 'http://127.0.0.1:54321';
    final key = env['SUPABASE_ANON_KEY']!;
    final pw = env['DEMO_PASSWORD']!;
    final mgr = SupabaseClient(url, key, authOptions: const AuthClientOptions(authFlowType: AuthFlowType.implicit));
    final worker = SupabaseClient(url, key, authOptions: const AuthClientOptions(authFlowType: AuthFlowType.implicit));
    await mgr.auth.signInWithPassword(email: 'production.manager@demo.spedwood.local', password: pw);
    await worker.auth.signInWithPassword(email: 'worker@demo.spedwood.local', password: pw);

    final tpl = await mgr.from('walk_templates').select('id').eq('org_id', org).eq('active', true).order('name').limit(1).single();
    final now = DateTime.now().toUtc();
    final walkId = await mgr.rpc('create_adhoc_walk', params: {
      'p_template_id': tpl['id'], 'p_assignee': worker.auth.currentUser!.id,
      'p_due_start': now.subtract(const Duration(minutes: 1)).toIso8601String(),
      'p_due_end': now.add(const Duration(hours: 1)).toIso8601String(), 'p_note': 'flutter live test',
    }) as String;

    final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath,
        options: OpenDatabaseOptions(version: LocalStore.schemaVersion, onCreate: LocalStore.createSchema, singleInstance: false));
    final store = LocalStore(db);
    final engine = SyncEngine(store: store, api: SupabaseRemoteApi(worker), deviceId: 'flutter-live', platform: 'android', appVersion: 'test');

    final bundle = await engine.refreshBundle(org);
    final walk = bundle.walks.firstWhere((w) => w.id == walkId);
    final photo = File('${Directory.systemTemp.path}/ssi-live-${now.millisecondsSinceEpoch}.jpg')
      ..writeAsBytesSync(base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));

    var t = DateTime.now().subtract(const Duration(minutes: 30));
    for (final (i, wp) in walk.points.indexed) {
      final cp = bundle.controlPoints[wp.controlPointId]!;
      final items = cp.itemsFor(walk);
      final answers = <String, Object?>{
        for (final it in items)
          it.id: switch (it.type) {
            'rating' => it.maxValue ?? 5, 'yes_no' => true, 'ok_nok' => 'ok', 'photo' => 'photo.jpg',
            'number' || 'temperature' || 'pressure' || 'dimension' => ((it.minValue ?? 0) + (it.maxValue ?? 0)) / 2,
            'single_choice' => it.options.firstOrNull ?? 'x', 'multi_choice' => [it.options.firstOrNull ?? 'x'], _ => 'x',
          },
      };
      final nok = i == 1;
      final r = PointResult(
        clientUuid: newUuid(), walkId: walk.id, controlPointId: cp.id, status: nok ? PointStatus.nok : PointStatus.ok,
        answers: answers, qrToken: cp.qrTokens.first, scannedAt: t, startedAt: t, finishedAt: t.add(const Duration(seconds: 30)),
        comment: nok ? 'test: uszkodzenie' : null, localPhotos: [photo.path],
      );
      expect(validateResult(r, cp, items), isNull, reason: cp.code);
      await store.saveResult(r);
      t = t.add(const Duration(seconds: 75));
    }
    await store.requestFinish(walk.id, t);

    final rep = await engine.push(org);
    expect(rep.error, isNull);
    expect(rep.rejected, isEmpty);
    expect(rep.accepted, walk.points.length);
    expect((await store.walkState(walk.id))!['server_status'], 'completed');

    // retry with the same UUIDs (lost response) must not duplicate
    await store.db.update('outbox', {'state': 'pending'});
    final again = await engine.push(org);
    expect(again.rejected, isEmpty);
    final rows = await mgr.from('walk_point_results').select('id').eq('walk_id', walk.id);
    expect(rows.length, walk.points.length);
    final issues = await mgr.from('issues').select('number').eq('walk_id', walk.id);
    expect(issues.length, 1);
  }, skip: live ? false : 'set SSI_LIVE=1 to run against a local stack', timeout: const Timeout(Duration(minutes: 2)));
}
