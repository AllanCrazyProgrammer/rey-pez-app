import Foundation

enum EstadoPedido: Equatable {
    case pedido(PedidoCrudos, sinConexion: Bool)
    case sinSesion
    case sinDatos
}

// Lee el pedido directamente de Firestore con la sesión de la app. Solo hace lecturas.
enum ConsultaPedido {
    private enum Fallo: Error { case sesionVencida, servidor(Int) }

    static func cargar(ahora: Date = Date()) async -> EstadoPedido {
        guard let sesion = SesionWidget.leer() else { return .sinSesion }
        let hoy = DiaPedido.clave(ahora)
        do {
            let token = try await renovar(sesion)
            let ruta = "https://firestore.googleapis.com/v1/projects/\(sesion.proyecto)/databases/(default)/documents:runQuery"
            var solicitud = URLRequest(url: URL(string: ruta)!, timeoutInterval: 15)
            solicitud.httpMethod = "POST"
            solicitud.setValue("application/json", forHTTPHeaderField: "Content-Type")
            solicitud.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            solicitud.httpBody = try PedidoCrudos.consulta(fecha: hoy)
            let pedido = try PedidoCrudos(respuesta: try await enviar(solicitud), fecha: hoy, ahora: ahora)
            // Si la sesión se cerró durante la consulta, no volver a mostrar datos.
            guard SesionWidget.leer() != nil else { return .sinSesion }
            SesionWidget.ultimoPedido = pedido
            return .pedido(pedido, sinConexion: false)
        } catch Fallo.sesionVencida {
            // La app pudo guardar otra sesión mientras tanto; borrar solo la rechazada.
            if SesionWidget.leer() == sesion { SesionWidget.borrar() }
            return .sinSesion
        } catch {
            // Sin internet: el último pedido sirve solo si es de hoy.
            guard let ultimo = SesionWidget.ultimoPedido, ultimo.fecha == hoy else { return .sinDatos }
            return .pedido(ultimo, sinConexion: true)
        }
    }

    private static func renovar(_ sesion: SesionWidget) async throws -> String {
        var direccion = URLComponents(string: "https://securetoken.googleapis.com/v1/token")!
        direccion.queryItems = [URLQueryItem(name: "key", value: sesion.apiKey)]
        var solicitud = URLRequest(url: direccion.url!, timeoutInterval: 15)
        solicitud.httpMethod = "POST"
        solicitud.setValue("application/json", forHTTPHeaderField: "Content-Type")
        solicitud.httpBody = try JSONSerialization.data(withJSONObject: [
            "grant_type": "refresh_token", "refresh_token": sesion.refreshToken
        ])
        let datos: Data
        do {
            datos = try await enviar(solicitud)
        } catch Fallo.servidor(400) {
            // Firebase responde 400 si la cuenta se inhabilitó o la sesión se revocó.
            throw Fallo.sesionVencida
        }
        guard let token = (try JSONSerialization.jsonObject(with: datos) as? [String: Any])?["id_token"] as? String
        else { throw ErrorPedido.respuestaInvalida }
        return token
    }

    private static func enviar(_ solicitud: URLRequest) async throws -> Data {
        // Sin caché en disco: las respuestas llevan el token y los datos del pedido.
        let (datos, respuesta) = try await URLSession(configuration: .ephemeral).data(for: solicitud)
        let codigo = (respuesta as? HTTPURLResponse)?.statusCode ?? 0
        guard codigo == 200 else { throw Fallo.servidor(codigo) }
        return datos
    }
}
