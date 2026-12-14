/// Offline storage: cached bundle, the outbox of point results, and per-walk state.
/// Works on any sqflite_common [Database]: SQLCipher-encrypted on devices, FFI in unit tests.
library;

import 'dart:convert';

import 'package:sqflite_common/sqlite_api.dart';

import '../domain/models.dart';

enum OutboxState { pending, accepted, rejected }

class OutboxEntry {
  OutboxEntry(this.result, this.state, this.reason);
  final PointResult result;
  final OutboxState state;
  final String? reason;
}

class LocalStore {
  LocalStore(this.db);
  final Database db;

  static const schemaVersion = 1;

  static Future<void> createSchema(Database db, int version) async {
    await db.execute('create table kv (key text primary key, value text not null)');
    await db.execute('''
      create table outbox (
        client_uuid text primary key,
        walk_id text not null,
        control_point_id text not null,
        payload text not null,
        state text not null default 'pending',
        reason text,
        created_at integer not null,
        unique (walk_id, control_point_id)
      )''');
    await db.execute('create index outbox_state on outbox(state, walk_id)');
    await db.execute('''
      create table walk_state (
        walk_id text primary key,
        started_at text,
        finish_requested integer not null default 0,
        finished_at text,
        server_status text
      )''');
  }

  // ---- key/value ----------------------------------------------------------------------------
  Future<String?> get(String key) async {
    final r = await db.query('kv', where: 'key = ?', whereArgs: [key]);
    return r.isEmpty ? null : r.first['value'] as String;
  }

  Future<void> put(String key, String value) =>
      db.insert('kv', {'key': key, 'value': value}, conflictAlgorithm: ConflictAlgorithm.replace);

  // ---- bundle -------------------------------------------------------------------------------
  Future<void> saveBundle(Map<String, dynamic> json) async {
    await put('bundle', jsonEncode(json));
    await put('bundle_saved_at', DateTime.now().toUtc().toIso8601String());
  }

  Future<Bundle?> loadBundle() async {
    final s = await get('bundle');
    return s == null ? null : Bundle.fromJson(jsonDecode(s) as Map<String, dynamic>);
  }

  // ---- outbox -------------------------------------------------------------------------------
  /// Saves a result once per (walk, point). A second check of the same point replaces a
  /// pending/rejected one but never an accepted one (the server keeps the first accepted check).
  Future<bool> saveResult(PointResult r) async {
    return db.transaction((tx) async {
      final existing = await tx.query('outbox', where: 'walk_id = ? and control_point_id = ?', whereArgs: [r.walkId, r.controlPointId]);
      if (existing.isNotEmpty) {
        if (existing.first['state'] == OutboxState.accepted.name) return false;
        await tx.delete('outbox', where: 'client_uuid = ?', whereArgs: [existing.first['client_uuid']]);
      }
      await tx.insert('outbox', {
        'client_uuid': r.clientUuid,
        'walk_id': r.walkId,
        'control_point_id': r.controlPointId,
        'payload': jsonEncode(r.toLocalJson()),
        'state': OutboxState.pending.name,
        'created_at': DateTime.now().millisecondsSinceEpoch,
      });
      await tx.insert('walk_state', {'walk_id': r.walkId, 'started_at': r.scannedAt?.toUtc().toIso8601String()},
          conflictAlgorithm: ConflictAlgorithm.ignore);
      return true;
    });
  }

  Future<void> updatePayload(PointResult r) =>
      db.update('outbox', {'payload': jsonEncode(r.toLocalJson())}, where: 'client_uuid = ?', whereArgs: [r.clientUuid]);

  Future<List<OutboxEntry>> results({String? walkId, OutboxState? state}) async {
    final where = <String>[];
    final args = <Object>[];
    if (walkId != null) { where.add('walk_id = ?'); args.add(walkId); }
    if (state != null) { where.add('state = ?'); args.add(state.name); }
    final rows = await db.query('outbox', where: where.isEmpty ? null : where.join(' and '), whereArgs: args, orderBy: 'created_at');
    return rows
        .map((r) => OutboxEntry(
              PointResult.fromLocalJson(jsonDecode(r['payload'] as String) as Map<String, dynamic>),
              OutboxState.values.byName(r['state'] as String),
              r['reason'] as String?,
            ))
        .toList();
  }

  Future<int> pendingCount() async {
    final r = await db.rawQuery("select count(*) c from outbox where state = 'pending'");
    final finishing = await db.rawQuery('select count(*) c from walk_state where finish_requested = 1 and server_status is null');
    return (r.first['c'] as int) + (finishing.first['c'] as int);
  }

  Future<void> markAccepted(List<String> uuids) async {
    if (uuids.isEmpty) return;
    final batch = db.batch();
    for (final u in uuids) {
      batch.update('outbox', {'state': OutboxState.accepted.name, 'reason': null}, where: 'client_uuid = ?', whereArgs: [u]);
    }
    await batch.commit(noResult: true);
  }

  Future<void> markRejected(Map<String, String> reasons) async {
    if (reasons.isEmpty) return;
    final batch = db.batch();
    reasons.forEach((u, reason) {
      batch.update('outbox', {'state': OutboxState.rejected.name, 'reason': reason}, where: 'client_uuid = ?', whereArgs: [u]);
    });
    await batch.commit(noResult: true);
  }

  // ---- walk state ---------------------------------------------------------------------------
  Future<void> requestFinish(String walkId, DateTime at) => db.insert(
      'walk_state', {'walk_id': walkId, 'finish_requested': 1, 'finished_at': at.toUtc().toIso8601String()},
      conflictAlgorithm: ConflictAlgorithm.replace);

  Future<Map<String, Object?>?> walkState(String walkId) async {
    final r = await db.query('walk_state', where: 'walk_id = ?', whereArgs: [walkId]);
    return r.isEmpty ? null : r.first;
  }

  Future<void> setServerStatus(String walkId, String status) =>
      db.update('walk_state', {'server_status': status}, where: 'walk_id = ?', whereArgs: [walkId]);

  /// Walks that have something to upload: pending results or a finish not yet confirmed.
  Future<List<String>> walksToSync() async {
    final r = await db.rawQuery('''
      select walk_id from outbox where state = 'pending'
      union
      select walk_id from walk_state where finish_requested = 1 and server_status is null''');
    return r.map((e) => e['walk_id'] as String).toList();
  }

  /// Removes data of accepted results and finished walks older than [days] (keeps the device small).
  Future<void> prune({int days = 14}) async {
    final cutoff = DateTime.now().subtract(Duration(days: days)).millisecondsSinceEpoch;
    await db.delete('outbox', where: "state = 'accepted' and created_at < ?", whereArgs: [cutoff]);
  }
}
