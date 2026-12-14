import 'dart:async';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'config.dart';
import 'data/db_open.dart';
import 'data/local_store.dart';
import 'data/remote_api.dart';
import 'data/sync_engine.dart';
import 'domain/models.dart';

class Org {
  Org(this.id, this.name);
  final String id;
  final String name;
}

/// Application state: session, active organization, offline bundle and sync status.
class AppState extends ChangeNotifier {
  AppState(this.store);
  final LocalStore store;

  SupabaseClient get _sb => Supabase.instance.client;
  SyncEngine? engine;
  List<Org> orgs = [];
  Org? org;
  Bundle? bundle;
  bool online = true;
  bool syncing = false;
  DateTime? lastSync;
  int pending = 0;
  Map<String, String> lastRejected = {};
  Locale? locale;
  ThemeMode themeMode = ThemeMode.system;
  StreamSubscription<List<ConnectivityResult>>? _conn;
  Timer? _timer;

  bool get signedIn => _sb.auth.currentSession != null;
  String get userName => (_sb.auth.currentUser?.userMetadata?['full_name'] as String?) ?? _sb.auth.currentUser?.email ?? '';

  Future<void> init() async {
    final lang = await store.get('lang');
    if (lang != null && lang.isNotEmpty) locale = Locale(lang);
    final t = await store.get('theme');
    themeMode = ThemeMode.values.where((m) => m.name == t).firstOrNull ?? ThemeMode.system;
    bundle = await store.loadBundle();
    final ls = await store.get('last_push_at');
    lastSync = ls == null ? null : DateTime.tryParse(ls);
    pending = await store.pendingCount();
    _conn = Connectivity().onConnectivityChanged.listen((r) {
      final now = !r.contains(ConnectivityResult.none);
      if (now && !online) unawaited(sync());
      online = now;
      notifyListeners();
    });
    _timer = Timer.periodic(const Duration(minutes: 2), (_) => sync());
    if (signedIn) await _afterLogin();
  }

  Future<String?> signIn(String email, String password) async {
    try {
      await _sb.auth.signInWithPassword(email: email.trim(), password: password);
    } on AuthException {
      return 'login';
    }
    await _afterLogin();
    if (org == null) return 'no_org';
    return null;
  }

  Future<void> _afterLogin() async {
    final id = await deviceId(store);
    engine = SyncEngine(
      store: store,
      api: SupabaseRemoteApi(_sb),
      deviceId: id,
      platform: Platform.isIOS ? 'ios' : 'android',
      appVersion: AppConfig.appVersion,
    );
    try {
      final rows = await _sb.from('memberships').select('org_id, organizations(name)').eq('active', true).eq('user_id', _sb.auth.currentUser!.id);
      orgs = [for (final r in rows) Org(r['org_id'] as String, ((r['organizations'] as Map?)?['name'] as String?) ?? '')];
      await store.put('orgs', orgs.map((o) => '${o.id}\t${o.name}').join('\n'));
    } catch (_) {
      // offline start: use the cached list
      final cached = await store.get('orgs');
      orgs = [
        for (final l in (cached ?? '').split('\n').where((l) => l.contains('\t'))) Org(l.split('\t')[0], l.split('\t')[1]),
      ];
    }
    final saved = await store.get('org_id');
    org = orgs.where((o) => o.id == saved).firstOrNull ?? orgs.firstOrNull;
    notifyListeners();
    unawaited(sync());
  }

  Future<void> selectOrg(Org o) async {
    org = o;
    await store.put('org_id', o.id);
    bundle = null;
    notifyListeners();
    await sync();
  }

  /// Push first (never lose field data), then refresh the bundle.
  Future<void> sync() async {
    final e = engine;
    final o = org;
    if (e == null || o == null || syncing || !signedIn) return;
    syncing = true;
    notifyListeners();
    try {
      final rep = await e.push(o.id);
      if (rep.rejected.isNotEmpty) lastRejected = {...lastRejected, ...rep.rejected};
      if (rep.ok) {
        lastSync = DateTime.now();
        bundle = await e.refreshBundle(o.id);
        online = true;
      } else {
        online = false;
      }
    } catch (_) {
      online = false;
    } finally {
      pending = await store.pendingCount();
      syncing = false;
      notifyListeners();
    }
  }

  Future<void> saveResult(PointResult r) async {
    await store.saveResult(r);
    pending = await store.pendingCount();
    notifyListeners();
    unawaited(sync());
  }

  Future<void> finishWalk(String walkId) async {
    await store.requestFinish(walkId, DateTime.now());
    pending = await store.pendingCount();
    notifyListeners();
    unawaited(sync());
  }

  Future<void> setLocale(String? lang) async {
    locale = (lang == null || lang.isEmpty) ? null : Locale(lang);
    await store.put('lang', lang ?? '');
    notifyListeners();
  }

  Future<void> setTheme(ThemeMode m) async {
    themeMode = m;
    await store.put('theme', m.name);
    notifyListeners();
  }

  Future<void> signOut() async {
    if (await store.pendingCount() > 0) await sync();
    await _sb.auth.signOut();
    engine = null;
    org = null;
    orgs = [];
    notifyListeners();
  }

  @override
  void dispose() {
    _conn?.cancel();
    _timer?.cancel();
    super.dispose();
  }
}
