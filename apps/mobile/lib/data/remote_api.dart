/// Server access used by the sync engine. Abstract so the engine can be unit-tested with a fake.
library;

import 'dart:io';

import 'package:supabase_flutter/supabase_flutter.dart';

abstract class RemoteApi {
  Future<Map<String, dynamic>> fetchBundle(String orgId, {int hoursAhead = 24});
  Future<Map<String, dynamic>> syncWalk(Map<String, Object?> payload);
  /// Uploads a local file into the private media bucket; returns the storage path.
  Future<String> uploadPhoto(String localPath, String storagePath);
}

class SupabaseRemoteApi implements RemoteApi {
  SupabaseRemoteApi(this.client);
  final SupabaseClient client;

  @override
  Future<Map<String, dynamic>> fetchBundle(String orgId, {int hoursAhead = 24}) async {
    final r = await client.rpc('my_walk_bundle', params: {'p_org': orgId, 'p_hours_ahead': hoursAhead});
    return Map<String, dynamic>.from(r as Map);
  }

  @override
  Future<Map<String, dynamic>> syncWalk(Map<String, Object?> payload) async {
    final r = await client.rpc('sync_walk', params: {'p': payload});
    return Map<String, dynamic>.from(r as Map);
  }

  @override
  Future<String> uploadPhoto(String localPath, String storagePath) async {
    try {
      await client.storage.from('media').upload(storagePath, File(localPath),
          fileOptions: const FileOptions(contentType: 'image/jpeg', upsert: false));
    } on StorageException catch (e) {
      // Already uploaded by a previous, interrupted sync: treat as success (idempotent).
      if (e.statusCode != '409' && !(e.message.toLowerCase().contains('exists'))) rethrow;
    }
    return storagePath;
  }
}
