import AppKit
import SwiftUI

// Dibuja el widget en una Mac con datos de ejemplo, sin iPhone ni Firebase:
//   swiftc -parse-as-library -target "$(uname -m)-apple-macos13.0" -o /tmp/vista \
//     scripts/ios/vista-previa-widget.swift \
//     ios/App/Widget/{PedidoCrudos,SesionWidget,ConsultaPedido,VistasPedidoCrudos}.swift
//   /tmp/vista widget.png
@main
struct VistaPrevia {
    @MainActor static func main() throws {
        let columnas = ["Med", "Med-Esp", "Med-gde", "Gde", "Extra", "Jumbo", "Cam s/c", "Lag gde"]
        let cantidades: [(String, [Double])] = [
            ("Ozuna", [20, 0, 35, 12, 0, 4, 0, 0]), ("Catarro", [15, 8, 0, 10, 6, 0, 0, 0]),
            ("Otilio", [0, 0, 12, 14, 0, 0, 5, 0]), ("Veronica", [10, 0, 0, 0, 7.5, 0, 0, 2]), ("8a", [6, 0, 0, 0, 0, 0, 0, 0])
        ]
        let clientes = cantidades.map { nombre, taras in
            ClientePedido(nombre: nombre, medidas: zip(columnas, taras).filter { $1 > 0 }
                .map { FilaPedido(nombre: PedidoCrudos.formatearMedida($0), taras: $1) })
        }.sorted { $0.taras > $1.taras }
        let medidas = columnas.indices.map { i in
            FilaPedido(nombre: PedidoCrudos.formatearMedida(columnas[i]), taras: cantidades.reduce(0) { $0 + $1.1[i] })
        }
        let ahora = Date()
        let pedido = PedidoCrudos(fecha: "", actualizado: ahora, id: nil, medidas: medidas, clientes: clientes)
        let estado = EstadoPedido.pedido(pedido, sinConexion: false)
        let vacio = EstadoPedido.pedido(PedidoCrudos(fecha: "", actualizado: ahora, id: nil, medidas: [], clientes: []), sinConexion: false)

        // Medidas de los widgets en un iPhone de 393 × 852 puntos.
        func widget(_ estado: EstadoPedido, _ tamano: TamanoWidget) -> some View {
            VistaPedidoCrudos(estado: estado, fecha: ahora, tamano: tamano)
                .padding(16)
                .frame(width: tamano == .chico ? 158 : 338, height: tamano == .grande ? 354 : 158)
                .background(Puerto.fondo)
                .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        }
        let hoja = HStack(alignment: .top, spacing: 22) {
            VStack(spacing: 22) {
                HStack(spacing: 22) { widget(estado, .chico); widget(.pedido(pedido, sinConexion: true), .chico) }
                widget(estado, .mediano)
                HStack(spacing: 22) { widget(vacio, .chico); widget(.sinSesion, .chico) }
            }
            widget(estado, .grande)
        }
        .padding(28)
        .background(Color(hex: 0x8fa3bf))

        let render = ImageRenderer(content: hoja)
        render.scale = 2
        guard let imagen = render.cgImage,
              let png = NSBitmapImageRep(cgImage: imagen).representation(using: .png, properties: [:])
        else { throw ErrorPedido.respuestaInvalida }
        try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
    }
}
