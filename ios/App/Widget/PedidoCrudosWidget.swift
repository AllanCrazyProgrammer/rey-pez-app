import SwiftUI
import WidgetKit

struct EntradaPedido: TimelineEntry {
    let date: Date
    let estado: EstadoPedido
}

struct ProveedorPedido: TimelineProvider {
    func placeholder(in context: Context) -> EntradaPedido {
        EntradaPedido(date: Date(), estado: .pedido(.ejemplo, sinConexion: false))
    }

    func getSnapshot(in context: Context, completion: @escaping (EntradaPedido) -> Void) {
        // La galería de widgets muestra un ejemplo, sin consultar la base.
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(EntradaPedido(date: Date(), estado: await ConsultaPedido.cargar())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<EntradaPedido>) -> Void) {
        Task {
            let ahora = Date()
            let estado = await ConsultaPedido.cargar(ahora: ahora)
            var entradas = [EntradaPedido(date: ahora, estado: estado)]
            let manana = DiaPedido.siguiente(ahora)
            // iOS puede retrasar la consulta: a medianoche se quita el pedido de ayer.
            if case .pedido = estado { entradas.append(EntradaPedido(date: manana, estado: .sinDatos)) }
            // iOS permite entre 40 y 70 actualizaciones al día. Abrir y cerrar la app también actualiza.
            let siguiente = min(ahora.addingTimeInterval(30 * 60), manana)
            completion(Timeline(entries: entradas, policy: .after(siguiente)))
        }
    }
}

struct ContenidoWidget: View {
    @Environment(\.widgetFamily) private var familia
    let entrada: EntradaPedido

    var body: some View {
        let vista = VistaPedidoCrudos(estado: entrada.estado, fecha: entrada.date, tamano: tamano).widgetURL(enlace)
        if #available(iOS 17.0, *) {
            vista.containerBackground(Puerto.fondo, for: .widget)
        } else {
            vista.padding(16).background(Puerto.fondo)
        }
    }

    private var tamano: TamanoWidget {
        switch familia {
        case .systemSmall: return .chico
        case .systemMedium: return .mediano
        default: return .grande
        }
    }

    private var enlace: URL? {
        guard case let .pedido(pedido, _) = entrada.estado else { return nil }
        return pedido.enlace
    }
}

@main
struct PedidoCrudosWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: SesionWidget.tipoWidget, provider: ProveedorPedido()) { ContenidoWidget(entrada: $0) }
            .configurationDisplayName("Pedido de crudos")
            .description("Taras y kilos del pedido de crudos de hoy.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

extension PedidoCrudos {
    static let ejemplo = PedidoCrudos(
        fecha: "", actualizado: Date(), id: nil,
        medidas: [FilaPedido(nombre: "Med c/c", taras: 30), FilaPedido(nombre: "Gde c/c", taras: 20), FilaPedido(nombre: "Extra c/c", taras: 10)],
        clientes: [
            ClientePedido(nombre: "Cliente 1", medidas: [FilaPedido(nombre: "Med c/c", taras: 30), FilaPedido(nombre: "Extra c/c", taras: 10)]),
            ClientePedido(nombre: "Cliente 2", medidas: [FilaPedido(nombre: "Gde c/c", taras: 20)])
        ])
}
