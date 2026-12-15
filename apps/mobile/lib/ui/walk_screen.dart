import 'package:material_ui/material_ui.dart';

import '../data/local_store.dart';
import '../domain/models.dart';
import '../domain/qr.dart';
import '../domain/rules.dart';
import 'point_screen.dart';
import 'scan_screen.dart';
import 'scope.dart';
import 'sync_bar.dart';
import 'theme.dart';

class WalkScreen extends StatefulWidget {
  const WalkScreen({super.key, required this.walkId});
  final String walkId;
  @override
  State<WalkScreen> createState() => _WalkScreenState();
}

class _WalkScreenState extends State<WalkScreen> {
  List<OutboxEntry> _local = [];
  Map<String, Object?>? _state;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reload();
  }

  Future<void> _reload() async {
    final s = AppScope.read(context);
    final local = await s.store.results(walkId: widget.walkId);
    final st = await s.store.walkState(widget.walkId);
    if (mounted) setState(() { _local = local; _state = st; });
  }

  Map<String, ({String status, OutboxState? state, String? reason})> _statuses(Walk w) {
    final m = <String, ({String status, OutboxState? state, String? reason})>{};
    w.doneOnServer.forEach((k, v) => m[k] = (status: v, state: OutboxState.accepted, reason: null));
    for (final e in _local) {
      m[e.result.controlPointId] = (status: e.result.status.wire, state: e.state, reason: e.reason);
    }
    return m;
  }

  Future<void> _scan(Walk w, Bundle b) async {
    final l = context.l;
    final st = _statuses(w);
    final done = st.entries.where((e) => e.value.state != OutboxState.rejected).map((e) => e.key).toSet();
    final res = await Navigator.push<ScanResult>(context, MaterialPageRoute(builder: (_) => const ScanScreen()));
    if (res == null || !mounted) return;
    final token = tokenFromPayload(res.raw);
    final m = token == null ? ScanMatch(ScanCheck.unknownCode) : matchScan(token, w, b.controlPoints);
    String? error = switch (m.check) {
      ScanCheck.unknownCode => l.unknownCode,
      ScanCheck.notInWalk => l.notInWalk(m.point!.code),
      _ => null,
    };
    if (error == null && done.contains(m.point!.id)) error = l.alreadyDone(m.point!.code);
    if (error == null && w.enforceOrder) {
      final next = nextRequiredPoint(w, done);
      if (next != null && next != m.point!.id) error = l.wrongOrder(b.controlPoints[next]?.code ?? '?');
    }
    if (error != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error, style: const TextStyle(fontSize: 16)), backgroundColor: nokColor));
      return;
    }
    await Navigator.push(context, MaterialPageRoute(
      builder: (_) => PointScreen(walk: w, point: m.point!, qrToken: token!, scannedAt: res.at),
    ));
    await _reload();
  }

  Future<void> _skip(Walk w, ControlPoint cp) async {
    final l = context.l;
    final ctl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text('${l.skipPoint}: ${cp.code}'),
        content: TextField(controller: ctl, autofocus: true, decoration: InputDecoration(labelText: l.skipReason)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.cancel)),
          FilledButton(onPressed: () => Navigator.pop(c, ctl.text.trim().isNotEmpty), child: Text(l.confirm)),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final now = DateTime.now();
    await AppScope.read(context).saveResult(PointResult(
      clientUuid: newUuid(), walkId: w.id, controlPointId: cp.id, status: PointStatus.skipped,
      answers: const {}, skipReason: ctl.text.trim(), startedAt: now, finishedAt: now,
    ));
    await _reload();
  }

  Future<void> _finish(Walk w) async {
    final l = context.l;
    final st = _statuses(w);
    final missing = w.points.where((p) => p.required && !(st[p.controlPointId] != null && st[p.controlPointId]!.state != OutboxState.rejected && st[p.controlPointId]!.status != 'skipped')).length;
    if (missing > 0) {
      final go = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          content: Text(l.finishIncomplete(missing)),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.cancel)),
            FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(l.confirm)),
          ],
        ),
      );
      if (go != true) return;
    }
    if (!mounted) return;
    await AppScope.read(context).finishWalk(w.id);
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final l = context.l;
    final b = s.bundle;
    final w = b?.walks.where((x) => x.id == widget.walkId).firstOrNull;
    if (b == null || w == null) return Scaffold(appBar: AppBar(), body: Center(child: Text(l.noWalks)));
    final st = _statuses(w);
    final finished = (_state?['finish_requested'] as int? ?? 0) == 1 || w.status == 'completed' || w.status == 'incomplete';
    return Scaffold(
      appBar: AppBar(title: Text(w.title)),
      body: Column(children: [
        const SyncBar(),
        Expanded(
          child: ListView.separated(
            itemCount: w.points.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (context, i) {
              final p = w.points[i];
              final cp = b.controlPoints[p.controlPointId];
              final r = st[p.controlPointId];
              return ListTile(
                leading: _StatusIcon(r?.status, r?.state),
                title: Text('${p.position}. ${cp?.code ?? ''} ${cp?.name ?? ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text([
                  if (cp?.location != null) cp!.location!,
                  if (r?.state == OutboxState.rejected) '${l.rejectedTitle}: ${reasonText(l, r!.reason ?? '')}',
                  if (r?.state == OutboxState.pending) l.pendingItems(1),
                ].join('\n')),
                trailing: (r == null || r.state == OutboxState.rejected) && !finished && cp != null
                    ? IconButton(tooltip: l.skipPoint, icon: const Icon(Icons.redo), onPressed: () => _skip(w, cp))
                    : null,
              );
            },
          ),
        ),
        if (!finished)
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(children: [
                Expanded(
                  flex: 2,
                  child: FilledButton.icon(icon: const Icon(Icons.qr_code_scanner, size: 28), label: Text(l.scanPoint), onPressed: () => _scan(w, b)),
                ),
                const SizedBox(width: 12),
                Expanded(child: OutlinedButton(onPressed: () => _finish(w), child: Text(l.finishWalk))),
              ]),
            ),
          ),
        if (finished) Padding(padding: const EdgeInsets.all(16), child: Text(l.walkStatus((_state?['server_status'] as String?) ?? w.status))),
      ]),
    );
  }
}

class _StatusIcon extends StatelessWidget {
  const _StatusIcon(this.status, this.state);
  final String? status;
  final OutboxState? state;
  @override
  Widget build(BuildContext context) {
    if (state == OutboxState.rejected) return const Icon(Icons.error, color: nokColor, size: 32);
    final (icon, color) = switch (status) {
      null => (Icons.radio_button_unchecked, Colors.grey),
      'ok' => (Icons.check_circle, okColor),
      'na' => (Icons.remove_circle_outline, Colors.grey),
      'skipped' => (Icons.redo, warnColor),
      'critical' => (Icons.dangerous, criticalColor),
      'needs_repair' => (Icons.build_circle, warnColor),
      _ => (Icons.cancel, nokColor),
    };
    return Stack(children: [
      Icon(icon, color: color, size: 32),
      if (state == OutboxState.pending) const Positioned(right: 0, bottom: 0, child: Icon(Icons.schedule, size: 14)),
    ]);
  }
}
