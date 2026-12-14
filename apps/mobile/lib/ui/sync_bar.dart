import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'scope.dart';
import 'theme.dart';

class SyncBar extends StatelessWidget {
  const SyncBar({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final l = context.l;
    final time = s.lastSync == null ? l.never : DateFormat.Hm().format(s.lastSync!.toLocal());
    return Material(
      color: s.online ? Theme.of(context).colorScheme.surfaceContainerHighest : warnColor.withValues(alpha: 0.2),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Row(children: [
          Icon(s.online ? Icons.cloud_done_outlined : Icons.cloud_off_outlined),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (!s.online) Text(l.offline, style: const TextStyle(fontWeight: FontWeight.w600)),
              Text(l.lastSync(time)),
              if (s.pending > 0) Text(l.pendingItems(s.pending), style: const TextStyle(fontWeight: FontWeight.w600)),
            ]),
          ),
          s.syncing
              ? const SizedBox(width: 32, height: 32, child: CircularProgressIndicator())
              : IconButton(iconSize: 32, tooltip: l.syncNow, onPressed: s.sync, icon: const Icon(Icons.sync)),
        ]),
      ),
    );
  }
}
