/// Build-time configuration. Nothing secret is compiled in: the anon (publishable) key only
/// allows what Row Level Security permits for the signed-in user.
///
///   flutter run --dart-define=SUPABASE_URL=https://xyz.supabase.co --dart-define=SUPABASE_ANON_KEY=...
library;

class AppConfig {
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');
  static const appVersion = String.fromEnvironment('APP_VERSION', defaultValue: '0.1.0');

  static bool get isConfigured => supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;
}
