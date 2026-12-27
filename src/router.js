import Vue from 'vue';
import Router from 'vue-router';
import { appIphone } from '@/utils/appIphone';
import { auth } from '@/firebase';
const Home = () => import('./views/Home.vue');
const MenuRapido = () => import('./views/MenuRapido.vue');
const NoteMenu = () => import('./views/NoteMenu.vue');
const SaleNote = () => import('@/views/SaleNote.vue');
const AddClient = () => import('@/components/Clientes/AddClient.vue');
const Sacadas = () => import('@/views/Sacadas.vue');
const SacadasMenu = () => import('@/views/SacadasMenu.vue');
const GestionarProductos = () => import('@/components/Medidas/GestionarProductos.vue');
const GestionarMedidas = () => import('@/components/Medidas/GestionarMedidas.vue');
const GestionarProveedores = () => import('@/components/Proveedores/GestionarProveedores.vue');
const Existencias = () => import('@/components/Existencias/Existencias.vue');
const AnalisisStock = () => import('@/views/AnalisisStock.vue');
const AsesorExperto = () => import('@/views/AsesorExperto.vue');
const CuentasMexico = () => import('@/views/CuentasMexico.vue');
const OzunaCuentasMenu = () => import('@/views/CuentasClientes/OzunaCuentasMenu.vue');
const CuentasOzuna = () => import('@/views/CuentasClientes/CuentasOzuna.vue');
const CatarroCuentasMenu = () => import('@/views/CuentasClientes/CatarroCuentasMenu.vue');
const JoselitoCuentasMenu = () => import('@/views/CuentasClientes/JoselitoCuentasMenu.vue');
const EmbarquesMenu = () => import('@/views/Embarques/EmbarquesMenu.vue');
const VentasYGananciasCatarro = () => import('@/views/CuentasClientes/VentasYGananciasCatarro.vue');
const VentasYGananciasJoselito = () => import('@/views/CuentasClientes/VentasYGananciasJoselito.vue');
const VeronicaCuentasMenu = () => import('@/views/CuentasClientes/VeronicaCuentasMenu.vue');
const VentasYGananciasVeronica = () => import('@/views/CuentasClientes/VentasYGananciasVeronica.vue');
const ListaEmbarques = () => import('@/views/Embarques/ListaEmbarques.vue');
const NuevoEmbarque = () => import('@/views/Embarques/NuevoEmbarque.vue');
const Rendimientos = () => import('@/views/Embarques/Rendimientos.vue');
const RecuperacionEmergencia = () => import('@/views/Embarques/RecuperacionEmergencia.vue');
const GestionCostos = () => import('@/components/Costos/GestionCostos.vue');
import Login from './views/Login.vue';
const OtilioCuentasMenu = () => import('@/views/CuentasClientes/OtilioCuentasMenu.vue');
const OtilioIndependienteCuentasMenu = () => import('@/views/CuentasClientes/OtilioIndependienteCuentasMenu.vue');
const CuentaCliente = () => import('@/views/CuentasClientes/CuentaCliente.vue');
const CuentasAllanCamaron = () => import('@/views/CuentasClientes/CuentasAllanCamaron.vue');
const ProcesosMenu = () => import('@/views/Procesos/ProcesosMenu.vue');
const Preparacion = () => import('@/views/Procesos/Preparacion.vue');
const PedidosMenu = () => import('@/views/Procesos/PedidosMenu.vue');
const Pedidos = () => import('@/views/Procesos/Pedidos.vue');
const PedidosCrudo = () => import('@/views/Procesos/PedidosCrudo.vue');
const PedidoCrudosImpresion = () => import('@/views/Procesos/PedidoCrudosImpresion.vue');
const PedidosLimpio = () => import('@/views/Procesos/PedidosLimpio.vue');
const PedidoLimpioImpresion = () => import('@/views/Procesos/PedidoLimpioImpresion.vue');
const Bitacoras = () => import('@/views/Procesos/Bitacoras.vue');
const DeudasMenu = () => import('@/views/Procesos/DeudasMenu.vue');
const NuevaDeuda = () => import('@/views/Procesos/NuevaDeuda.vue');
const ListaDeudas = () => import('@/views/Procesos/ListaDeudas.vue');
const PrestamosMenu = () => import('@/views/Procesos/PrestamosMenu.vue');
const PrestamosCuentas = () => import('@/views/Procesos/PrestamosCuentas.vue');
const PrestamosPablo = () => import('@/views/Procesos/PrestamosPablo.vue');
const Taras = () => import('@/views/Procesos/Taras.vue');
const Alan = () => import('@/views/Procesos/Alan.vue');
const Marie = () => import('@/views/Procesos/Marie.vue');
const ExistenciasCrudos = () => import('@/views/ExistenciasCrudos.vue');
const RegistroCrudos = () => import('@/views/RegistroCrudos.vue');
const BarcosMenu = () => import('@/views/Barcos/BarcosMenu.vue');
const NuevaDeudaBarco = () => import('@/views/Barcos/NuevaDeudaBarco.vue');
const ListaDeudasBarcos = () => import('@/views/Barcos/ListaDeudasBarcos.vue');
const ResumenMensualBarcos = () => import('@/views/Barcos/ResumenMensualBarcos.vue');
const GestionTripulantes = () => import('@/views/Barcos/GestionTripulantes.vue');
const EntradaProductoBarco = () => import('@/views/Barcos/EntradaProductoBarco.vue');
const Journal = () => import('@/views/Procesos/Journal.vue');

Vue.use(Router);

const routes = [
  {
    path: '/despicadoras',
    name: 'DespicadorasMenu',
    component: () => import('@/views/Pesadas/DespicadorasMenu.vue')
  },
  {
    path: '/pesadas',
    name: 'PesadasHistorial',
    component: () => import('@/views/Pesadas/PesadasHistorial.vue')
  },
  {
    // Pesada a granel: después de "Terminé de pesar" en modo rápido. Antes de /pesadas/:fecha.
    path: '/pesadas/:fecha/granel',
    name: 'PesadasGranel',
    component: () => import('@/views/Pesadas/PesadasGranel.vue'),
    props: true
  },
  {
    // Modo rápido (zoom in): una pesada a la vez. Antes de /pesadas/:fecha.
    path: '/pesadas/:fecha/rapida',
    name: 'PesadasRapida',
    component: () => import('@/views/Pesadas/PesadasRapida.vue'),
    props: true
  },
  {
    // Ajustes de pesadas (engrane del historial): medidas por defecto de Pesar rápido. Antes de /pesadas/:fecha.
    path: '/pesadas/ajustes',
    name: 'PesadasAjustes',
    component: () => import('@/views/Pesadas/PesadasAjustes.vue')
  },
  {
    path: '/pesadas/:fecha',
    name: 'PesadasDia',
    component: () => import('@/views/Pesadas/PesadasDia.vue'),
    props: true
  },
  {
    path: '/bascula',
    name: 'BasculaDiagnostico',
    component: () => import('@/views/Bascula/BasculaDiagnostico.vue')
  },
  {
    path: '/login',
    name: 'Login',
    component: Login
  },
  {
    path: '/iphone',
    name: 'InstalarIphone',
    component: () => import('./views/InstalarIphone.vue'),
    meta: { public: true }
  },
  {
    path: '/mi-cuenta',
    name: 'MiCuenta',
    component: () => import('./views/MiCuenta.vue')
  },
  {
    path: '/noteMenu',
    name: 'NoteMenu',
    component: NoteMenu,
  },
  {
    path: '/',
    name: 'home',
    component: Home,
    meta: { public: true },
  },
  {
    // Accesos adicionales de las aplicaciones móviles.
    path: '/menu-rapido',
    name: 'MenuRapido',
    component: MenuRapido
  },
  {
    path: '/sale-note/:noteId?',
    name: 'SaleNote',
    component: () => import('@/views/SaleNote.vue')
  },
  {
    path: '/add-client',
    name: 'AddClient',
    component: AddClient, // Asegúrate de que AddClient esté importado correctamente
  },
  {
    path: "/editar-nota/:noteId",
    name: "editar-nota",
    component: SaleNote,
    props: true
  },
  {
    path: '/sacadas',
    name: 'SacadasMenu',
    component: SacadasMenu
  },
  {
    path: '/sacadas/new',
    name: 'NuevaSacada',
    component: Sacadas
  },
  {
    path: '/sacadas/:id',
    name: 'DetalleSacada',
    component: Sacadas,
    props: true
  },
  {
    path: '/gestionar-productos',
    name: 'GestionarProductos',
    component: GestionarProductos
  },
  {
    path: '/gestionar-medidas',
    name: 'GestionarMedidas',
    component: GestionarMedidas
  },
  {
    path: '/gestionar-proveedores',
    name: 'GestionarProveedores',
    component: GestionarProveedores
  },
  {
    path: '/existencias',
    name: 'Existencias',
    component: Existencias
  },
  {
    path: '/analisis-stock',
    name: 'AnalisisStock',
    component: AnalisisStock
  },
  {
    path: '/reporte-consumo',
    name: 'ReporteConsumoMedidas',
    component: () => import('@/views/ReporteConsumoMedidas.vue')
  },
  {
    path: '/asesor-experto',
    name: 'AsesorExperto',
    component: AsesorExperto
  },
  {
    path: '/existencias-crudos',
    name: 'ExistenciasCrudos',
    component: ExistenciasCrudos
  },
  {
    path: '/existencias-crudos/new',
    name: 'NuevoRegistroCrudos',
    component: RegistroCrudos
  },
  {
    path: '/existencias-crudos/:id',
    name: 'EditarRegistroCrudos',
    component: RegistroCrudos,
    props: true
  },
  {
    path: '/cuentas-mexico',
    name: 'CuentasMexico',
    component: CuentasMexico
  },
  {
    path: '/cuentas-allan',
    name: 'CuentasAllanCamaron',
    component: CuentasAllanCamaron
  },
  {
    path: '/cuentas-ozuna',
    name: 'ozuna-cuentas-menu',
    component: OzunaCuentasMenu
  },
  {
    path: '/cuentas-ozuna/nueva',
    name: 'nueva-cuenta-ozuna',
    component: CuentasOzuna
  },
  {
    path: '/cuentas-ozuna/:id',
    name: 'ver-cuenta-ozuna',
    component: CuentasOzuna
  },
  {
    path: '/cuentas-ozuna/:id?',
    name: 'CuentasOzuna',
    component: CuentasOzuna
  },
  {
    path: '/cuentas-catarro',
    name: 'catarro-cuentas-menu',
    component: CatarroCuentasMenu
  },
  {
    path: '/cuentas-catarro/nueva',
    name: 'nueva-cuenta-catarro',
    component: CuentaCliente,
    props: { clienteId: 'catarro' },
  },
  {
    path: '/cuentas-catarro/:id',
    name: 'ver-cuenta-catarro',
    component: CuentaCliente,
    props: { clienteId: 'catarro' },
  },
  {
    path: '/cuentas-catarro/:id?',
    name: 'CuentasCatarro',
    component: CuentaCliente,
    props: { clienteId: 'catarro' },
  },
  {
    path: '/cuentas-joselito',
    name: 'joselito-cuentas-menu',
    component: JoselitoCuentasMenu
  },
  {
    path: '/cuentas-joselito/nueva',
    name: 'nueva-cuenta-joselito',
    component: CuentaCliente,
    props: { clienteId: 'joselito' },
  },
  {
    path: '/cuentas-joselito/:id',
    name: 'ver-cuenta-joselito',
    component: CuentaCliente,
    props: { clienteId: 'joselito' },
  },
  {
    path: '/cuentas-joselito/:id?',
    name: 'CuentasJoselito',
    component: CuentaCliente,
    props: { clienteId: 'joselito' },
  },
  {
    path: '/embarques-menu',
    name: 'EmbarquesMenu',
    component: EmbarquesMenu
  },
  {
    path: "/ventas-ganancias-catarro",
    name: 'VentasYGananciasCatarro',
    component: VentasYGananciasCatarro
  },
  {
    path: "/ventas-ganancias-joselito",
    name: 'VentasYGananciasJoselito',
    component: VentasYGananciasJoselito
  },
  {
    path: '/cuentas-veronica',
    name: 'veronica-cuentas-menu',
    component: VeronicaCuentasMenu
  },
  {
    path: '/cuentas-veronica/nueva',
    name: 'nueva-cuenta-veronica',
    component: CuentaCliente,
    props: { clienteId: 'veronica' },
  },
  {
    path: '/cuentas-veronica/:id',
    name: 'ver-cuenta-veronica',
    component: CuentaCliente,
    props: { clienteId: 'veronica' },
  },
  {
    path: '/cuentas-veronica/:id?',
    name: 'CuentasVeronica',
    component: CuentaCliente,
    props: { clienteId: 'veronica' },
  },
  {
    path: "/ventas-ganancias-veronica",
    name: 'VentasYGananciasVeronica',
    component: VentasYGananciasVeronica
  },
  
  {
    path: "/embarques",
    name: 'ListaEmbarques',
    component: ListaEmbarques
  },
  {
    path: "/embarques/recuperacion-emergencia",
    name: 'RecuperacionEmergencia',
    component: RecuperacionEmergencia
  },
  {
    path: "/embarques/:id",
    name: 'EditarEmbarque',
    component: NuevoEmbarque
  },
  {
    path: '/nuevo-embarque',
    name: 'NuevoEmbarque',
    component: NuevoEmbarque
  },
  {
    path: '/embarques/:id/rendimientos',
    name: 'Rendimientos', // Cambiamos 'rendimientos' a 'Rendimientos' con mayúscula
    component: Rendimientos,
    props: true
  },
  {
    path: '/embarques/:id/costos',
    name: 'GestionCostos',
    component: GestionCostos,
    props: true
  },
  {
    path: '/cuenta-fletes',
    name: 'CuentaFletes',
    component: () => import('@/views/Embarques/CuentaFletes.vue')
  },
  {
    path: '/cuentas-otilio',
    name: 'otilio-cuentas-menu',
    component: OtilioCuentasMenu
  },
  {
    path: '/cuentas-otilio/nueva',
    name: 'nueva-cuenta-otilio',
    component: CuentaCliente,
    props: { clienteId: 'otilio' },
  },
  {
    path: '/cuentas-otilio/:id',
    name: 'ver-cuenta-otilio',
    component: CuentaCliente,
    props: { clienteId: 'otilio' },
  },
  {
    path: '/cuentas-otilio/:id?',
    name: 'CuentasOtilio',
    component: CuentaCliente,
    props: { clienteId: 'otilio' },
  },
  {
    path: '/cuentas-otilio-independiente',
    name: 'otilio-independiente-cuentas-menu',
    component: OtilioIndependienteCuentasMenu
  },
  {
    path: '/cuentas-otilio-independiente/nueva',
    name: 'nueva-cuenta-otilio-independiente',
    component: CuentaCliente,
    props: { clienteId: 'otilioIndependiente' },
  },
  {
    path: '/cuentas-otilio-independiente/:id',
    name: 'ver-cuenta-otilio-independiente',
    component: CuentaCliente,
    props: { clienteId: 'otilioIndependiente' },
  },
  {
    path: '/cuentas-otilio-independiente/:id?',
    name: 'CuentasOtilioIndependiente',
    component: CuentaCliente,
    props: { clienteId: 'otilioIndependiente' },
  },
  {
    path: '/procesos',
    name: 'ProcesosMenu',
    component: ProcesosMenu
  },
  {
    path: '/procesos/maria',
    name: 'Maria',
    component: () => import(/* webpackChunkName: "maria" */ '@/views/Procesos/Maria.vue')
  },
  {
    path: '/procesos/arcade',
    name: 'MareaArcade',
    component: () => import(/* webpackChunkName: "marea-arcade" */ '@/views/Procesos/MareaArcade.vue')
  },
  {
    path: '/procesos/preparacion',
    name: 'Preparacion',
    component: Preparacion
  },
  {
    path: '/procesos/pedidos',
    name: 'PedidosMenu',
    component: PedidosMenu
  },
  {
    path: '/procesos/pedidos/nuevo',
    name: 'NuevoPedido',
    component: PedidosLimpio
  },
  {
    path: '/procesos/pedidos/crudo',
    name: 'PedidosCrudo',
    component: PedidosCrudo
  },
  {
    path: '/procesos/pedidos/limpio',
    name: 'PedidosLimpio',
    component: PedidosLimpio
  },
  {
    path: '/procesos/pedidos-crudos-impresion',
    name: 'PedidoCrudosImpresion',
    component: PedidoCrudosImpresion,
    props: true
  },
  {
    path: '/procesos/pedidos-limpio-impresion',
    name: 'PedidoLimpioImpresion',
    component: PedidoLimpioImpresion,
    props: true
  },
  {
    path: '/procesos/bitacoras',
    name: 'Bitacoras',
    component: Bitacoras
  },
  {
    path: '/procesos/journal',
    name: 'Journal',
    component: Journal
  },
  {
    path: '/procesos/journal/categoria/:id',
    name: 'JournalCategoria',
    component: Journal,
    props: true
  },
  {
    path: '/procesos/journal/entrada/:id',
    name: 'JournalEntrada',
    component: Journal,
    props: true
  },
  {
    path: '/procesos/deudas',
    name: 'DeudasMenu',
    component: DeudasMenu
  },
  {
    path: '/procesos/deudas/lista',
    name: 'ListaDeudas',
    component: ListaDeudas
  },
  {
    path: '/procesos/deudas/nueva',
    name: 'NuevaDeuda',
    component: NuevaDeuda
  },
  {
    path: '/procesos/prestamos',
    name: 'PrestamosMenu',
    component: PrestamosMenu
  },
  {
    path: '/procesos/prestamos/despicadoras',
    name: 'PrestamosDespicadoras',
    component: PrestamosCuentas,
    props: { tipo: 'despicadoras' }
  },
  {
    path: '/procesos/prestamos/trabajadores',
    name: 'PrestamosTrabajadores',
    component: PrestamosCuentas,
    props: { tipo: 'trabajadores' }
  },
  {
    path: '/procesos/prestamos/pablo',
    name: 'PrestamosPablo',
    component: PrestamosPablo
  },
  {
    path: '/procesos/taras',
    name: 'Taras',
    component: Taras
  },
  {
    path: '/procesos/descargas',
    name: 'Descargas',
    component: () => import('@/views/Procesos/Descargas.vue')
  },
  {
    path: '/procesos/alan',
    name: 'Alan',
    component: Alan
  },
  {
    path: '/procesos/alan/marie',
    name: 'Marie',
    component: Marie
  },
  {
    path: '/barcos',
    name: 'BarcosMenu',
    component: BarcosMenu
  },
  {
    path: '/barcos/deudas/nueva',
    name: 'NuevaDeudaBarco',
    component: NuevaDeudaBarco
  },
  {
    path: '/barcos/deudas/lista',
    name: 'ListaDeudasBarcos',
    component: ListaDeudasBarcos
  },
  {
    path: '/barcos/resumen-mensual',
    name: 'ResumenMensualBarcos',
    component: ResumenMensualBarcos
  },
  {
    path: '/barcos/tripulantes',
    name: 'GestionTripulantes',
    component: GestionTripulantes
  },
  {
    path: '/barcos/entrada-producto',
    name: 'EntradaProductoBarco',
    component: EntradaProductoBarco
  }
];

const router = new Router({
  // Las apps instaladas resuelven las rutas localmente desde el mismo index.html.
  mode: ['electron', 'android', 'ios'].includes(process.env.VUE_APP_TARGET) ? 'hash' : 'history',
  // El teclado puede dejar la ventana desplazada al pasar del acceso al panel.
  scrollBehavior: appIphone ? (to, from, guardada) => {
    if (guardada) return guardada;
    if (from.name === 'NuevoEmbarque' && to.name === 'EditarEmbarque') return;
    if (to.name !== from.name) return { x: 0, y: 0 };
  } : undefined,
  base: process.env.BASE_URL,
  routes
});

// Navigation guard
router.beforeEach(async (to, from, next) => {
  try {
    if (appIphone) {
      // También cubre los íconos que guardan la URL de instalación. Validar
      // antes de montar vistas con caché privada, incluso al volver atrás.
      await auth.authStateReady();
      const sesion = JSON.parse(localStorage.getItem('user') || 'null');
      const correo = auth.currentUser?.email;
      const valida = correo && sesion?.firebase && sesion.userId && sesion.username === correo.split('@')[0];
      if (!valida) return next(to.name === 'Login' ? undefined : { path: '/login', replace: true });
      return next(['Login', 'InstalarIphone'].includes(to.name) ? { path: '/', replace: true } : undefined);
    }

    if (to.name === 'MiCuenta') return next('/');

    // MODO DESARROLLO: Comentar/descomentar las siguientes líneas para bypassing temporal
    if (process.env.NODE_ENV === 'development') {
      next();
      return;
    }

    // Home es de acceso libre para que la calculadora pueda usarse sin
    // solicitar usuario y contraseña.
    if (to.matched.some(route => route.meta.public)) {
      next();
      return;
    }

    // Verificar autenticación de manera más robusta
    const userString = localStorage.getItem('user');
    let isAuthenticated = false;
    
    if (userString) {
      try {
        const user = JSON.parse(userString);
        isAuthenticated = user && user.username;
      } catch (e) {
        // Si hay error al parsear, limpiar localStorage corrupto
        
        localStorage.removeItem('user');
        isAuthenticated = false;
      }
    }

    // Logging para depuración
    

    // Si la ruta es login y el usuario está autenticado, redirigir al home
    if (to.path === '/login' && isAuthenticated) {
      
      next('/');
      return;
    }

    // Si la ruta no es login y el usuario no está autenticado, redirigir a login
    if (to.path !== '/login' && !isAuthenticated) {
      
      next('/login');
      return;
    }

    
    next();
  } catch (error) {
    console.error('Error en navigation guard:', error);
    // En caso de error, conservar accesibles login y las rutas públicas.
    if (to.path === '/login' || (!appIphone && to.matched.some(route => route.meta.public))) {
      next();
    } else {
      next('/login');
    }
  }
});

export default router;
