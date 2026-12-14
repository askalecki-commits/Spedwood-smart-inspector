import 'package:material_ui/material_ui.dart';

import 'scope.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});
  static const _langs = {'pl': 'Polski', 'en': 'English', 'uk': 'Українська', 'de': 'Deutsch'};

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final l = context.l;
    return Scaffold(
      appBar: AppBar(title: Text(l.settings)),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text(s.userName, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 16),
        if (s.orgs.length > 1)
          DropdownButtonFormField<String>(
            initialValue: s.org?.id,
            decoration: InputDecoration(labelText: l.organization),
            items: [for (final o in s.orgs) DropdownMenuItem(value: o.id, child: Text(o.name))],
            onChanged: (id) => s.selectOrg(s.orgs.firstWhere((o) => o.id == id)),
          ),
        const SizedBox(height: 16),
        DropdownButtonFormField<String>(
          initialValue: s.locale?.languageCode ?? '',
          decoration: InputDecoration(labelText: l.language),
          items: [
            DropdownMenuItem(value: '', child: Text(l.themeSystem)),
            for (final e in _langs.entries) DropdownMenuItem(value: e.key, child: Text(e.value)),
          ],
          onChanged: (v) => s.setLocale(v),
        ),
        const SizedBox(height: 16),
        DropdownButtonFormField<ThemeMode>(
          initialValue: s.themeMode,
          decoration: InputDecoration(labelText: l.theme),
          items: [
            DropdownMenuItem(value: ThemeMode.system, child: Text(l.themeSystem)),
            DropdownMenuItem(value: ThemeMode.light, child: Text(l.themeLight)),
            DropdownMenuItem(value: ThemeMode.dark, child: Text(l.themeDark)),
          ],
          onChanged: (v) => s.setTheme(v ?? ThemeMode.system),
        ),
        const SizedBox(height: 32),
        OutlinedButton.icon(
          icon: const Icon(Icons.logout),
          label: Text(l.signOut),
          onPressed: () async {
            await s.signOut();
            if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
          },
        ),
      ]),
    );
  }
}
