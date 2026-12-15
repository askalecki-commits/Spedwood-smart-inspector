/// QR payloads are `<APP_URL>/q/<token>` (no confidential data). A raw token is also accepted.
library;

final _token = RegExp(r'^[A-Za-z0-9_-]{16,64}$');

/// Extracts the opaque token from a scanned payload, or null if the code is not ours.
String? tokenFromPayload(String raw) {
  final s = raw.trim();
  if (_token.hasMatch(s)) return s;
  final uri = Uri.tryParse(s);
  if (uri == null || !(uri.scheme == 'https' || uri.scheme == 'http')) return null;
  final seg = uri.pathSegments;
  final i = seg.lastIndexOf('q');
  if (i < 0 || i + 1 >= seg.length) return null;
  final t = seg[i + 1];
  return _token.hasMatch(t) ? t : null;
}
