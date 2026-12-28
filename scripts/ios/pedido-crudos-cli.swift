import Foundation

// Herramienta de tests/widget-ios.test.cjs. Ejecuta el cálculo del widget fuera del iPhone.
@main
struct PedidoCrudosCLI {
    static func main() throws {
        let opciones = CommandLine.arguments
        if opciones[1] == "consulta" {
            return FileHandle.standardOutput.write(try PedidoCrudos.consulta(fecha: opciones[2]))
        }
        if opciones[1] == "dia" {
            let fecha = ISO8601DateFormatter().date(from: opciones[2])!
            let zona = TimeZone(identifier: opciones[3])!
            print(DiaPedido.clave(fecha, zona: zona), ISO8601DateFormatter().string(from: DiaPedido.siguiente(fecha, zona: zona)))
            return
        }
        let entrada = FileHandle.standardInput.readDataToEndOfFile()
        let pedido = try PedidoCrudos(respuesta: entrada, fecha: opciones[2], ahora: Date(timeIntervalSince1970: 0))
        func filas(_ filas: [FilaPedido]) -> [[String: Any]] {
            filas.map { ["nombre": $0.nombre, "taras": $0.taras, "kilos": $0.kilos] }
        }
        // Pasa por Codable, igual que el último pedido guardado en el teléfono.
        let copia = try JSONDecoder().decode(PedidoCrudos.self, from: JSONEncoder().encode(pedido))
        FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: [
            "taras": copia.taras, "kilos": copia.kilos, "enlace": copia.enlace.absoluteString, "vacio": copia.vacio,
            "medidas": filas(copia.medidas),
            "clientes": copia.clientes.map {
                ["nombre": $0.nombre, "taras": $0.taras, "kilos": $0.kilos, "medidas": filas($0.medidas)] as [String: Any]
            }
        ] as [String: Any]))
    }
}
