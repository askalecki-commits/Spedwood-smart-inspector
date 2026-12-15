import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import 'scope.dart';

/// Live camera scanner. Deliberately no "pick from gallery" option: a check requires
/// physical presence at the code (anti-fraud, see docs/ANTI_FRAUD.md).
/// Returns the raw scanned value and the scan time.
class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key, this.title});
  final String? title;
  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class ScanResult {
  ScanResult(this.raw, this.at);
  final String raw;
  final DateTime at;
}

class _ScanScreenState extends State<ScanScreen> {
  final _controller = MobileScannerController(detectionSpeed: DetectionSpeed.noDuplicates, formats: const [BarcodeFormat.qrCode]);
  bool _done = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title ?? l.scanPoint), actions: [
        IconButton(iconSize: 32, icon: const Icon(Icons.flashlight_on_outlined), onPressed: _controller.toggleTorch),
      ]),
      body: Stack(children: [
        MobileScanner(
          controller: _controller,
          onDetect: (capture) {
            final raw = capture.barcodes.firstOrNull?.rawValue;
            if (raw == null || _done) return;
            _done = true;
            Navigator.pop(context, ScanResult(raw, DateTime.now()));
          },
          errorBuilder: (context, error) => Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(l.cameraDenied, textAlign: TextAlign.center))),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: Container(
            width: double.infinity,
            color: Colors.black54,
            padding: const EdgeInsets.all(16),
            child: Text(l.scanHint, style: const TextStyle(color: Colors.white, fontSize: 16), textAlign: TextAlign.center),
          ),
        ),
      ]),
    );
  }
}
