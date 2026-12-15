import 'dart:io';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

/// Minimal finger signature pad; exports a PNG file stored with the result photos.
class SignaturePad extends StatefulWidget {
  const SignaturePad({super.key, required this.onSaved, required this.directory});
  final ValueChanged<String?> onSaved;
  final String directory;
  @override
  State<SignaturePad> createState() => _SignaturePadState();
}

class _SignaturePadState extends State<SignaturePad> {
  final List<List<Offset>> _strokes = [];
  final _key = GlobalKey();

  Future<void> _export() async {
    if (_strokes.isEmpty) { widget.onSaved(null); return; }
    final box = _key.currentContext!.size!;
    final rec = ui.PictureRecorder();
    final canvas = Canvas(rec);
    canvas.drawRect(Offset.zero & box, Paint()..color = Colors.white);
    _SigPainter(_strokes).paint(canvas, box);
    final img = await rec.endRecording().toImage(box.width.ceil(), box.height.ceil());
    final bytes = await img.toByteData(format: ui.ImageByteFormat.png);
    final f = File('${widget.directory}/sig-${DateTime.now().millisecondsSinceEpoch}.png');
    await f.writeAsBytes(bytes!.buffer.asUint8List());
    widget.onSaved(f.path);
  }

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(
        key: _key,
        height: 160,
        decoration: BoxDecoration(color: Colors.white, border: Border.all(color: Colors.grey)),
        child: GestureDetector(
          onPanStart: (d) => setState(() => _strokes.add([d.localPosition])),
          onPanUpdate: (d) => setState(() => _strokes.last.add(d.localPosition)),
          onPanEnd: (_) => _export(),
          child: CustomPaint(painter: _SigPainter(_strokes), size: Size.infinite),
        ),
      ),
      Align(
        alignment: Alignment.centerRight,
        child: TextButton(onPressed: () { setState(_strokes.clear); widget.onSaved(null); }, child: Text(MaterialLocalizations.of(context).deleteButtonTooltip)),
      ),
    ]);
  }
}

class _SigPainter extends CustomPainter {
  _SigPainter(this.strokes);
  final List<List<Offset>> strokes;
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = Colors.black..strokeWidth = 3..strokeCap = StrokeCap.round..style = PaintingStyle.stroke;
    for (final s in strokes) {
      final path = Path();
      for (var i = 0; i < s.length; i++) {
        i == 0 ? path.moveTo(s[i].dx, s[i].dy) : path.lineTo(s[i].dx, s[i].dy);
      }
      canvas.drawPath(path, p);
    }
  }
  @override
  bool shouldRepaint(covariant _SigPainter old) => true;
}
