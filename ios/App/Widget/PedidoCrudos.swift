import Foundation

// Cálculo del pedido de crudos del día para el widget. Solo usa Foundation, para probarlo
// fuera del iPhone. Las reglas son las de `agregarCrudos` en src/utils/inicio.js (panel de
// inicio); tests/widget-ios.test.cjs compara los dos resultados.
struct FilaPedido: Codable, Equatable {
    var nombre: String
    var taras: Double
    var kilos: Double { taras * 19 }
}

struct ClientePedido: Codable, Equatable {
    var nombre: String
    var medidas: [FilaPedido]
    var taras: Double { medidas.reduce(0) { $0 + $1.taras } }
    var kilos: Double { taras * 19 }
}

struct PedidoCrudos: Codable, Equatable {
    var fecha: String
    var actualizado: Date
    // Solo si hay un único pedido de crudos: es el que se abre al tocar el widget.
    var id: String?
    var medidas: [FilaPedido]
    var clientes: [ClientePedido]
    var taras: Double { clientes.reduce(0) { $0 + $1.taras } }
    var kilos: Double { taras * 19 }
    var vacio: Bool { clientes.isEmpty }

    // Dirección que recibe la app al tocar el widget (src/services/widgetIos.js).
    var enlace: URL {
        var partes = URLComponents()
        partes.scheme = "reypez"
        partes.host = "pedido-crudos"
        if let id = id { partes.queryItems = [URLQueryItem(name: "id", value: id)] }
        return partes.url!
    }
}

enum ErrorPedido: Error { case respuestaInvalida }

extension PedidoCrudos {
    // Cuerpo de documents:runQuery. Misma consulta que el panel de inicio, sin traer
    // los campos que el widget no usa.
    static func consulta(fecha: String) throws -> Data {
        try JSONSerialization.data(withJSONObject: ["structuredQuery": [
            "from": [["collectionId": "pedidos"]],
            "select": ["fields": ["tipo", "pedidos", "columnas"].map { ["fieldPath": $0] }],
            "where": ["fieldFilter": [
                "field": ["fieldPath": "fecha"], "op": "EQUAL", "value": ["stringValue": fecha]
            ]]
        ]])
    }

    init(respuesta: Data, fecha: String, ahora: Date) throws {
        guard let renglones = try JSONSerialization.jsonObject(with: respuesta) as? [[String: Any]],
              !renglones.contains(where: { $0["error"] != nil }) else { throw ErrorPedido.respuestaInvalida }
        var ids: [String] = []
        var medidas = Acumulado()
        var clientes = Acumulado()
        var porCliente: [String: Acumulado] = [:]

        for renglon in renglones {
            guard let documento = renglon["document"] as? [String: Any],
                  let campos = documento["fields"] as? [String: Any],
                  Self.texto(campos["tipo"]) == "crudo" else { continue }
            if let nombre = documento["name"] as? String, let id = nombre.split(separator: "/").last {
                ids.append(String(id))
            }
            let columnas = Self.lista(campos["columnas"]).compactMap(Self.texto)
            let nombres = Dictionary(columnas.map { ($0.lowercased(), $0) }, uniquingKeysWith: { $1 })
            let orden = columnas.map { $0.lowercased() }
            for (cliente, valor) in Self.mapa(campos["pedidos"]).sorted(by: { $0.key < $1.key }) {
                var fila: [String: Double] = [:]
                for (medida, cantidad) in Self.mapa(valor).sorted(by: { $0.key < $1.key }) {
                    fila[medida.lowercased()] = Self.numero(cantidad)
                }
                // En el orden de las columnas del pedido (por tamaño); las demás, al final.
                let claves = fila.keys.sorted {
                    let a = orden.firstIndex(of: $0) ?? Int.max, b = orden.firstIndex(of: $1) ?? Int.max
                    return a == b ? $0 < $1 : a < b
                }
                for clave in claves {
                    guard let taras = fila[clave], taras != 0 else { continue }
                    let medida = Self.formatearMedida(nombres[clave] ?? clave)
                    let grupo = clientes.sumar(cliente, taras)
                    porCliente[grupo, default: Acumulado()].sumar(medida, taras)
                    medidas.sumar(medida, taras, orden: orden.firstIndex(of: clave) ?? Int.max)
                }
            }
        }

        self.fecha = fecha
        actualizado = ahora
        id = ids.count == 1 ? ids[0] : nil
        self.medidas = medidas.filas
        self.clientes = clientes.claves
            .map { ClientePedido(nombre: clientes.grupos[$0]!.nombre, medidas: porCliente[$0]!.filas) }
            .sorted { $0.taras == $1.taras ? $0.nombre < $1.nombre : $0.taras > $1.taras }
    }

    // El catálogo solo distingue con cabeza (c/c) y sin cabeza (s/c).
    static func formatearMedida(_ medida: String) -> String {
        let nombre = medida.trimmingCharacters(in: .whitespacesAndNewlines)
        let conTipo = nombre.range(of: #"[cs]\s*/\s*c$"#, options: [.regularExpression, .caseInsensitive])
        return conTipo == nil ? nombre + " c/c" : nombre
    }

    // Valores con tipo de la API REST de Firestore.
    private static func campo(_ valor: Any?, _ tipo: String) -> Any? { (valor as? [String: Any])?[tipo] }
    private static func texto(_ valor: Any?) -> String? { campo(valor, "stringValue") as? String }
    private static func mapa(_ valor: Any?) -> [String: Any] {
        (campo(valor, "mapValue") as? [String: Any])?["fields"] as? [String: Any] ?? [:]
    }
    private static func lista(_ valor: Any?) -> [Any] {
        (campo(valor, "arrayValue") as? [String: Any])?["values"] as? [Any] ?? []
    }
    private static func numero(_ valor: Any?) -> Double {
        let numero: Double?
        if let entero = campo(valor, "integerValue") {
            numero = (entero as? String).flatMap(Double.init) ?? (entero as? NSNumber)?.doubleValue
        } else if let decimal = campo(valor, "doubleValue") {
            numero = (decimal as? NSNumber)?.doubleValue
        } else {
            numero = texto(valor).flatMap { Double($0.trimmingCharacters(in: .whitespacesAndNewlines)) }
        }
        guard let resultado = numero, resultado.isFinite else { return 0 }
        return resultado
    }
}

// Suma por nombre sin distinguir mayúsculas, acentos ni espacios repetidos
// (`normalizarClaveMedida`). Conserva el primer nombre visto.
private struct Acumulado {
    var claves: [String] = []
    var grupos: [String: (nombre: String, taras: Double, orden: Int)] = [:]
    var filas: [FilaPedido] {
        claves.enumerated().sorted {
            let a = grupos[$0.element]!.orden, b = grupos[$1.element]!.orden
            return a == b ? $0.offset < $1.offset : a < b
        }.map { FilaPedido(nombre: grupos[$0.element]!.nombre, taras: grupos[$0.element]!.taras) }
    }

    @discardableResult
    mutating func sumar(_ nombre: String, _ taras: Double, orden: Int = 0) -> String {
        let clave = nombre.trimmingCharacters(in: .whitespacesAndNewlines)
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "es")).lowercased()
            .replacingOccurrences(of: #"(\d)\s*-\s*(\d)"#, with: "$1/$2", options: .regularExpression)
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
        if let previo = grupos[clave] {
            grupos[clave] = (previo.nombre, previo.taras + taras, min(previo.orden, orden))
        } else {
            claves.append(clave)
            grupos[clave] = (nombre, taras, orden)
        }
        return clave
    }
}

enum DiaPedido {
    // La fecha del teléfono, igual que `obtenerFechaActualISO` en la app.
    static func clave(_ fecha: Date, zona: TimeZone = .current) -> String {
        var calendario = Calendar(identifier: .gregorian)
        calendario.timeZone = zona
        let dia = calendario.dateComponents([.year, .month, .day], from: fecha)
        return String(format: "%04d-%02d-%02d", dia.year!, dia.month!, dia.day!)
    }

    static func siguiente(_ fecha: Date, zona: TimeZone = .current) -> Date {
        var calendario = Calendar(identifier: .gregorian)
        calendario.timeZone = zona
        return calendario.date(byAdding: .day, value: 1, to: calendario.startOfDay(for: fecha))!
    }
}
