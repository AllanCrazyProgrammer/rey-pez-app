import SwiftUI

// Las vistas no dependen de WidgetKit: scripts/ios/vista-previa-widget.swift las dibuja en una Mac.
enum Puerto {
    static let fondo = Color(hex: 0x0b1024)
    static let panel = Color(hex: 0x202c50)
    static let texto = Color(hex: 0xf5f7ff)
    static let suave = Color(hex: 0xc1cce6)
    static let oro = Color(hex: 0xffcf49)
    static let menta = Color(hex: 0x5bf0ce)

    // Mismos colores que src/constants/coloresClientes.js.
    static func cliente(_ nombre: String) -> Color {
        switch nombre.trimmingCharacters(in: .whitespaces).uppercased() {
        case "8A", "JOSELITO": return Color(hex: 0x2196f3)
        case "CATARRO": return Color(hex: 0xff5252)
        case "OTILIO", "OTILIO INDEPENDIENTE": return Color(hex: 0xffeb3b)
        case "OZUNA": return Color(hex: 0x4caf50)
        case "VERONICA", "VERÓNICA", "LORENA": return Color(hex: 0xe67e22)
        case "ALLAN": return Color(hex: 0xb388ff)
        case "CANELO", "ELIZABETH": return Color(hex: 0x9b59b6)
        default: return Color(hex: 0x95a5a6)
        }
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16 & 0xff) / 255, green: Double(hex >> 8 & 0xff) / 255, blue: Double(hex & 0xff) / 255)
    }
}

enum Formato {
    private static let mexico = Locale(identifier: "es_MX")

    static func numero(_ valor: Double) -> String {
        let formato = NumberFormatter()
        formato.locale = mexico
        formato.numberStyle = .decimal
        formato.maximumFractionDigits = 1
        return formato.string(from: NSNumber(value: valor)) ?? "0"
    }

    static func fecha(_ fecha: Date, _ patron: String) -> String {
        let formato = DateFormatter()
        formato.locale = mexico
        formato.dateFormat = patron
        return formato.string(from: fecha)
    }

    // Casi todas las medidas son con cabeza; solo se marca la excepción (s/c).
    static func medida(_ nombre: String) -> String {
        nombre.hasSuffix(" c/c") ? String(nombre.dropLast(4)) : nombre
    }
}

enum TamanoWidget { case chico, mediano, grande }

struct VistaPedidoCrudos: View {
    let estado: EstadoPedido
    let fecha: Date
    let tamano: TamanoWidget

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(tamano == .chico ? "Crudos" : "Pedido de crudos").foregroundColor(Puerto.oro)
                Spacer(minLength: 4)
                Text(Formato.fecha(fecha, tamano == .chico ? "d MMM" : "EEE d MMM")).foregroundColor(Puerto.suave)
            }
            .font(.system(size: 13, weight: .bold, design: .rounded))
            .lineLimit(1)
            contenido
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    @ViewBuilder private var contenido: some View {
        switch estado {
        case .sinSesion:
            Aviso(icono: "person.crop.circle", texto: "Abre Rey Pez e inicia sesión")
        case .sinDatos:
            Aviso(icono: "wifi.slash", texto: "Esperando el pedido de hoy")
        case let .pedido(pedido, sinConexion):
            if pedido.vacio {
                Aviso(icono: "tray", texto: "Sin pedido de crudos hoy")
            } else {
                switch tamano {
                case .chico: VistaChica(pedido: pedido, sinConexion: sinConexion)
                case .mediano: VistaMediana(pedido: pedido, sinConexion: sinConexion)
                case .grande: VistaGrande(pedido: pedido, sinConexion: sinConexion)
                }
            }
        }
    }
}

private struct Aviso: View {
    let icono: String
    let texto: String
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: icono).font(.system(size: 24)).foregroundColor(Puerto.menta)
            Text(texto)
                .font(.system(size: 13, weight: .medium, design: .rounded))
                .foregroundColor(Puerto.texto)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct Totales: View {
    let pedido: PedidoCrudos
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(Formato.numero(pedido.taras)).font(.system(size: 32, weight: .heavy, design: .rounded))
                Text("taras").font(.system(size: 13, weight: .semibold, design: .rounded))
            }
            .foregroundColor(Puerto.texto)
            Text("\(Formato.numero(pedido.kilos)) kg")
                .font(.system(size: 13, weight: .semibold, design: .rounded))
                .foregroundColor(Puerto.menta)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
    }
}

private struct Actualizado: View {
    let pedido: PedidoCrudos
    let sinConexion: Bool
    var body: some View {
        HStack(spacing: 3) {
            if sinConexion { Image(systemName: "wifi.slash") }
            Text("Act. " + Formato.fecha(pedido.actualizado, "H:mm"))
        }
        .font(.system(size: 10, weight: .medium, design: .rounded))
        .foregroundColor(sinConexion ? Puerto.oro : Puerto.suave)
        .lineLimit(1)
    }
}

private struct Renglon: View {
    let fila: FilaPedido
    var body: some View {
        HStack(spacing: 4) {
            Text(Formato.medida(fila.nombre)).foregroundColor(Puerto.suave)
            Spacer(minLength: 2)
            Text(Formato.numero(fila.taras)).fontWeight(.bold).foregroundColor(Puerto.texto)
        }
        .font(.system(size: 12, design: .rounded))
        .lineLimit(1)
        .minimumScaleFactor(0.75)
    }
}

// Las medidas que no caben se suman en un último renglón: la lista siempre cuadra con el total.
func ajustar(_ filas: [FilaPedido], a limite: Int) -> [FilaPedido] {
    guard filas.count > limite else { return filas }
    let resto = filas[(limite - 1)...]
    return filas.prefix(limite - 1) + [FilaPedido(nombre: "Otras \(resto.count)", taras: resto.reduce(0) { $0 + $1.taras })]
}

private struct VistaChica: View {
    let pedido: PedidoCrudos
    let sinConexion: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Totales(pedido: pedido)
            Spacer(minLength: 2)
            // Aquí caben pocas: primero las de más taras.
            let filas = ajustar(pedido.medidas.sorted { $0.taras > $1.taras }, a: sinConexion ? 2 : 3)
            ForEach(filas.indices, id: \.self) { Renglon(fila: filas[$0]) }
            if sinConexion { Actualizado(pedido: pedido, sinConexion: true) }
        }
    }
}

private struct VistaMediana: View {
    let pedido: PedidoCrudos
    let sinConexion: Bool
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 0) {
                Totales(pedido: pedido)
                Spacer(minLength: 2)
                Actualizado(pedido: pedido, sinConexion: sinConexion)
            }
            .frame(width: 112, alignment: .leading)
            // Dos columnas de cuatro medidas, de arriba hacia abajo.
            let filas = ajustar(pedido.medidas, a: 8)
            columna(Array(filas.prefix(4)))
            columna(Array(filas.dropFirst(4)))
        }
        .frame(maxHeight: .infinity, alignment: .top)
    }

    private func columna(_ filas: [FilaPedido]) -> some View {
        VStack(spacing: 5) {
            ForEach(filas.indices, id: \.self) { Renglon(fila: filas[$0]) }
        }
        .padding(.top, 10)
        .frame(maxWidth: .infinity)
    }
}

private struct VistaGrande: View {
    let pedido: PedidoCrudos
    let sinConexion: Bool
    private let limite = 5

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .bottom) {
                Totales(pedido: pedido)
                Spacer()
                Actualizado(pedido: pedido, sinConexion: sinConexion)
            }
            let visibles = pedido.clientes.count > limite ? limite - 1 : pedido.clientes.count
            ForEach(0..<visibles, id: \.self) { renglon(pedido.clientes[$0]) }
            if visibles < pedido.clientes.count {
                let resto = pedido.clientes[visibles...]
                Text("Otros \(resto.count) clientes · \(Formato.numero(resto.reduce(0) { $0 + $1.taras })) taras")
                    .font(.system(size: 12, weight: .semibold, design: .rounded))
                    .foregroundColor(Puerto.suave)
            }
        }
    }

    private func renglon(_ cliente: ClientePedido) -> some View {
        HStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 2).fill(Puerto.cliente(cliente.nombre)).frame(width: 4)
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 4) {
                    Text(cliente.nombre)
                    Spacer(minLength: 4)
                    Text(Formato.numero(cliente.taras))
                    Text("taras").font(.system(size: 11, design: .rounded)).foregroundColor(Puerto.suave)
                }
                .font(.system(size: 14, weight: .bold, design: .rounded))
                .foregroundColor(Puerto.texto)
                Text(cliente.medidas.map { "\(Formato.medida($0.nombre)) \(Formato.numero($0.taras))" }.joined(separator: " · "))
                    .font(.system(size: 11, weight: .medium, design: .rounded))
                    .foregroundColor(Puerto.suave)
                    .minimumScaleFactor(0.75)
            }
            .lineLimit(1)
        }
        .padding(.vertical, 5)
        .padding(.horizontal, 8)
        .fixedSize(horizontal: false, vertical: true)
        .background(RoundedRectangle(cornerRadius: 8).fill(Puerto.panel))
    }
}
