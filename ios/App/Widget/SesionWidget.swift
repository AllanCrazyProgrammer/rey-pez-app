import Foundation
import Security

// Sesión que la app comparte con su widget. Se guarda en el Llavero, dentro del App Group
// de Rey Pez: ninguna otra app la puede leer, no se copia a iCloud ni a otro teléfono.
// El último pedido se guarda en el contenedor del mismo grupo.
struct SesionWidget: Codable, Equatable {
    static let grupo = "group.com.reypez.app"
    static let tipoWidget = "PedidoCrudos"

    var apiKey: String
    var proyecto: String
    var refreshToken: String

    private static var consulta: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: "widget", kSecAttrAccount: "sesion",
         kSecAttrAccessGroup: grupo]
    }

    static func leer() -> SesionWidget? {
        var resultado: CFTypeRef?
        let pedir = consulta.merging([kSecReturnData: true]) { $1 }
        guard SecItemCopyMatching(pedir as CFDictionary, &resultado) == errSecSuccess,
              let datos = resultado as? Data else { return nil }
        return try? JSONDecoder().decode(SesionWidget.self, from: datos)
    }

    @discardableResult
    func guardar() -> OSStatus {
        guard let datos = try? JSONEncoder().encode(self) else { return errSecParam }
        // El widget también se actualiza con la pantalla bloqueada.
        let valores: [CFString: Any] = [
            kSecValueData: datos, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        let estado = SecItemUpdate(Self.consulta as CFDictionary, valores as CFDictionary)
        guard estado == errSecItemNotFound else { return estado }
        return SecItemAdd(Self.consulta.merging(valores) { $1 } as CFDictionary, nil)
    }

    // Al cerrar sesión tampoco debe quedar el pedido en la pantalla de inicio.
    static func borrar() {
        SecItemDelete(consulta as CFDictionary)
        ultimoPedido = nil
    }

    static var ultimoPedido: PedidoCrudos? {
        get {
            UserDefaults(suiteName: grupo)?.data(forKey: "pedidoCrudos")
                .flatMap { try? JSONDecoder().decode(PedidoCrudos.self, from: $0) }
        }
        set {
            UserDefaults(suiteName: grupo)?.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "pedidoCrudos")
        }
    }
}
