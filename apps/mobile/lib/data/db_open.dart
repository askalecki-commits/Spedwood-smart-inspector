/// Opens the encrypted on-device database (SQLCipher). The random 256-bit key is generated
/// on first start and kept in the platform keystore (Keychain / Android Keystore).
library;

import 'dart:convert';
import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite_sqlcipher/sqflite.dart' as cipher;

import 'local_store.dart';

const _keyName = 'ssi_db_key';

Future<LocalStore> openLocalStore() async {
  const storage = FlutterSecureStorage();
  var key = await storage.read(key: _keyName);
  if (key == null) {
    final rnd = Random.secure();
    key = base64UrlEncode(List<int>.generate(32, (_) => rnd.nextInt(256)));
    await storage.write(key: _keyName, value: key);
  }
  final dir = await getApplicationSupportDirectory();
  final db = await cipher.openDatabase(
    p.join(dir.path, 'inspector.db'),
    password: key,
    version: LocalStore.schemaVersion,
    onCreate: LocalStore.createSchema,
  );
  return LocalStore(db);
}

/// Stable per-installation identifier (not a hardware ID), used for "last sync per device".
Future<String> deviceId(LocalStore store) async {
  var id = await store.get('device_id');
  if (id == null) {
    final rnd = Random.secure();
    id = List<int>.generate(16, (_) => rnd.nextInt(256)).map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    await store.put('device_id', id);
  }
  return id;
}
