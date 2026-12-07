import SwiftUI
import UIKit
import WebKit

@main
struct CalculatorApp: App {
    var body: some Scene {
        WindowGroup {
            CalculatorScreen()
        }
    }
}

private struct CalculatorScreen: View {
    @State private var webView: WKWebView?
    @State private var showError = false

    var body: some View {
        NavigationStack {
            CalculatorWebView(webView: $webView)
                .navigationTitle("Калькулятор зданий")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button(action: shareEstimate) {
                            Label("Поделиться сметой", systemImage: "square.and.arrow.up")
                        }
                        .disabled(webView == nil)
                    }
                }
                .alert("Смета недоступна", isPresented: $showError) {
                    Button("OK", role: .cancel) {}
                } message: {
                    Text("Задайте параметры и нажмите «Рассчитать стоимость».")
                }
        }
        .preferredColorScheme(.light)
    }

    private func shareEstimate() {
        guard let webView else { return }
        webView.evaluateJavaScript("""
            (() => {
              if (document.getElementById('estimate').hidden ||
                  document.getElementById('estimate-values').hidden) return null;
              const text = id => document.getElementById(id).textContent.trim();
              const value = id => document.getElementById(id).value;
              const insulated = document.querySelector('input[name="type"]:checked').value === 'warm';
              const dimensions = ['length', 'width', 'height'].map(value).join(' × ');
              const opening = id => Number(value(id)) > 0
                ? value(id) + ' × (' + value(id + '-width') + ' × ' + value(id + '-height') + ' м)'
                : '0';
              return [
                text('estimate-title'), text('estimate-region'),
                'Габариты: ' + dimensions + ' м',
                insulated ? 'Тёплое, панели ' + value('thickness') + ' мм' : 'Холодное, профлист',
                'Окна: ' + opening('windows'), 'Ворота: ' + opening('gates'),
                'Изготовление: ' + text('fabrication'), 'Монтаж: ' + text('installation'),
                'Итого: ' + text('total'), text('per-area')
              ].join(String.fromCharCode(10));
            })()
            """) { result, _ in
            guard let text = result as? String, !text.isEmpty,
                  let presenter = webView.window?.rootViewController else {
                showError = true
                return
            }
            let activity = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            activity.popoverPresentationController?.sourceView = presenter.view
            presenter.present(activity, animated: true)
        }
    }
}

private struct CalculatorWebView: UIViewRepresentable {
    @Binding var webView: WKWebView?

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator

        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            view.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
            DispatchQueue.main.async { webView = view }
        } else {
            view.loadHTMLString("<p>Не удалось загрузить калькулятор.</p>", baseURL: nil)
        }
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            let scheme = navigationAction.request.url?.scheme
            decisionHandler(scheme == "file" || scheme == "about" ? .allow : .cancel)
        }
    }
}
