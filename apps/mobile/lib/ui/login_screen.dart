import 'package:material_ui/material_ui.dart';

import 'scope.dart';
import 'theme.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() { _busy = true; _error = null; });
    final l = context.l;
    final res = await AppScope.read(context).signIn(_email.text, _password.text);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _error = switch (res) { null => null, 'no_org' => l.noOrganization, _ => l.loginFailed };
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Icon(Icons.fact_check_outlined, size: 64, color: brand),
                    const SizedBox(height: 12),
                    Text(l.appTitle, textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
                    const SizedBox(height: 24),
                    TextField(controller: _email, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email],
                        decoration: InputDecoration(labelText: l.email)),
                    const SizedBox(height: 12),
                    TextField(controller: _password, obscureText: true, autofillHints: const [AutofillHints.password],
                        onSubmitted: (_) => _submit(), decoration: InputDecoration(labelText: l.password)),
                    if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: nokColor))),
                    const SizedBox(height: 20),
                    FilledButton(onPressed: _busy ? null : _submit, child: _busy ? const CircularProgressIndicator() : Text(l.signIn)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
