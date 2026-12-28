import Capacitor
import WidgetKit

// Main.storyboard usa este controlador para registrar el complemento propio de la app.
class ReyPezViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetPlugin())
    }
}

// Entrega al widget la sesión de Firebase iniciada en la app (src/services/widgetIos.js).
@objc(WidgetPlugin)
class WidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WidgetPlugin"
    let jsName = "WidgetReyPez"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "guardarSesion", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "borrarSesion", returnType: CAPPluginReturnPromise)
    ]

    @objc func guardarSesion(_ call: CAPPluginCall) {
        guard let apiKey = call.getString("apiKey"), let proyecto = call.getString("proyecto"),
              let refreshToken = call.getString("refreshToken"), !refreshToken.isEmpty else {
            return call.reject("Faltan datos de la sesión")
        }
        let sesion = SesionWidget(apiKey: apiKey, proyecto: proyecto, refreshToken: refreshToken)
        if SesionWidget.leer() != sesion {
            SesionWidget.borrar()
            let estado = sesion.guardar()
            guard estado == errSecSuccess else { return call.reject("El Llavero respondió \(estado)") }
            Self.actualizar()
        }
        call.resolve()
    }

    @objc func borrarSesion(_ call: CAPPluginCall) {
        SesionWidget.borrar()
        Self.actualizar()
        call.resolve()
    }

    static func actualizar() {
        WidgetCenter.shared.reloadTimelines(ofKind: SesionWidget.tipoWidget)
    }
}
