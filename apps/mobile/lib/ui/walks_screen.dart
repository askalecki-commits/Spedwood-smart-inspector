import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../data/local_store.dart';
import '../domain/models.dart';
import 'scope.dart';
import 'settings_screen.dart';
import 'sync_bar.dart';
import 'walk_screen.dart';

class WalksScreen extends StatelessWidget {
  const WalksScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final l = context.l;
    final walks = [...?s.bundle?.walks]..sort((a, b) => a.dueStart.compareTo(b.dueStart));
    final fmt = DateFormat('dd.MM HH:mm');
    return Scaffold(
      appBar: AppBar(
        title: Text(l.myWalks),
        actions: [
          IconButton(
            tooltip: l.settings,
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SettingsScreen())),
          ),
        ],
      ),
      body: Column(children: [
        const SyncBar(),
        Expanded(
          child: RefreshIndicator(
            onRefresh: s.sync,
            child: walks.isEmpty
                ? ListView(children: [Padding(padding: const EdgeInsets.all(24), child: Text(l.noWalks, textAlign: TextAlign.center))])
                : FutureBuilder<List<OutboxEntry>>(
                    future: s.store.results(),
                    builder: (context, snap) {
                      final local = snap.data ?? const <OutboxEntry>[];
                      return ListView.separated(
                        itemCount: walks.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, i) {
                          final w = walks[i];
                          final done = {...w.doneOnServer.keys, ...local.where((e) => e.result.walkId == w.id && e.state != OutboxState.rejected).map((e) => e.result.controlPointId)};
                          return ListTile(
                            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            leading: CircleAvatar(backgroundColor: _color(w), child: Text('${done.length}')),
                            title: Text(w.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                            subtitle: Text('${l.due(fmt.format(w.dueStart.toLocal()), fmt.format(w.dueEnd.toLocal()))}\n${l.progress(done.length, w.points.length)} · ${w.status}'),
                            isThreeLine: true,
                            trailing: const Icon(Icons.chevron_right, size: 32),
                            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => WalkScreen(walkId: w.id))),
                          );
                        },
                      );
                    },
                  ),
          ),
        ),
      ]),
    );
  }

  Color _color(Walk w) {
    final c = w.color;
    if (c != null && RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(c)) return Color(int.parse('FF${c.substring(1)}', radix: 16));
    return Colors.blueGrey;
  }
}
