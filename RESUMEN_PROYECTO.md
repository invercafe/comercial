# Resumen del proyecto: Invercafe Cerritos Management Tool

**Stack:** Next.js (fork personalizado, App Router, `src/proxy.ts` en lugar de `middleware.ts`) · TypeScript · Prisma + SQLite · NextAuth · Tailwind · pdf-lib / pdfjs-dist · nodemailer.

## 1. Entidades y relaciones

```
User ─┬─< Contract (createdBy / approvedBy)
      ├─< Fixation (createdBy / approvedBy)
      ├─< Forward (createdBy)
      ├─< BuyerRefHistory (changedBy)
      ├─< ContractDocument (uploadedBy / sentBy)
      ├─< ShippingInstruction (receivedBy)
      └─< LogisticsEvidence (registeredBy)

Contract ─┬─< ContractLot ─┬─< Fixation (lotId opcional)
          │                ├─< Forward  (lotId opcional)
          │                ├─< PssShipment
          │                ├─< ShippingInstruction
          │                └─< LogisticsEvidence
          ├─< Fixation
          ├─< BuyerRefHistory
          └─< ContractDocument

Fixation ─< Forward (fixationId opcional)
Forward  ── Forward (rollover 1:1 vía previousForwardId)

ListOption (listas editables por categoría) y EmailNotification (cola de correos internos) son tablas sueltas.
```

| Entidad | Qué guarda | Notas clave |
|---|---|---|
| **User** | Nombre, email, hash, `role`, `active`, `signatureImageUrl` | Roles: ADMIN / VENDEDOR / APROBADOR |
| **Contract** | Datos comerciales del café: cliente, `clientFinal`, `buyerRef`, `clientEmail`, broker, cantidad, kg/unidad, calidad, certificación, mes/quincena/puerto de embarque, tipo de precio, posición futura, PSS requerida | `contractNumber` único. Guarda aprobación y 3 fechas de firma |
| **ContractLot** | Lote físico: `lotNumber`, tipo, ICO (`icoLotNumber` + `icoCoffeeYear`), unidades, contenedor, puerto, `logisticsStatus`, 3 fechas manuales | Únicos `(contractId, lotNumber)` y `(icoCoffeeYear, icoLotNumber)` |
| **Fixation** | Fijación de precio NY: cantidad, precio, fecha, aprobación | Ligada a contrato y, opcionalmente, a un lote |
| **Forward** | Cobertura FX: banco, tipo, fechas, monto USD, spot, puntos, tasa final, liquidación | Cubre una fijación o un lote sin fijación (`estimatedNyPrice`). Encadena rollovers |
| **ContractDocument** | Repositorio: archivo, tipo, notas, quién lo subió, envío por correo | Nunca se borra ni se sobrescribe. Cada subida es una versión |
| **BuyerRefHistory** | Historial versionado de la referencia del cliente | La vigente tiene `validTo = null` |
| **PssShipment** | Envío de muestra pre-embarque: fecha, guía DHL, aprobación | Se archiva con `active=false`, no se borra |
| **ShippingInstruction** | SI del cliente, como archivo y/o texto | Se archiva con `active=false` |
| **LogisticsEvidence** | Evidencia por etapa logística | Varias filas activas por lote y etapa |
| **ListOption** | Catálogos editables (clientes, bancos, puertos…) | Único `(category, value)` |
| **EmailNotification** | Cola de notificaciones internas | Se muestra en `/correos` |

## 2. Estados

| Enum | Valores |
|---|---|
| **ContractStatus** | `REGISTRADO` → `PENDIENTE_FIJACION` → `FIJADO_PARCIAL` → `FIJADO` · `CANCELADO` (anulado) |
| **ApprovalStatus** | `PENDIENTE` · `APROBADO` · `RECHAZADO` (contrato y fijación) |
| **ContractSignatureStatus** | `PENDIENTE` → `ENVIADO_CLIENTE` → `FIRMADO_CLIENTE` → `COMPLETADO` |
| **LogisticsStatus** | `TIENE_BOOKING` → `ASIGNADO` → `PROGRAMADO` → `DESPACHADO` → `TIENE_DOCS`, en orden estricto |
| **FxForwardStatus** | `ACTIVO` · `LIQUIDADO` · `ROLLOVER` |
| **FxDeliveryType** | `DELIVERY` · `NON_DELIVERY` |
| **DocumentKind** | `BORRADOR` · `FIRMADO_CLIENTE` · `FIRMADO_FINAL` · `OTRO` |

**Cómo se calculan:**
- `ContractStatus` lo recalcula `recomputeContractStatus` (src/lib/contracts.ts) a partir de las fijaciones aprobadas. Si hay lotes, cuenta lotes fijados contra lotes totales. Si no, compara cantidad fijada contra cantidad del contrato. `CANCELADO` es manual, vía `/anular`.
- `ContractSignatureStatus` se deriva siempre de las tres fechas (`sentToClientAt`, `clientSignedAt`, `ourSignedAt`) en src/lib/signature-status.ts. Nunca se deriva del último documento subido.

## 3. Estructura de carpetas

```
prisma/                  schema.prisma + 25 migraciones
src/
├─ proxy.ts / lib/auth*.ts   autenticación (NextAuth)
├─ app/
│  ├─ login/
│  ├─ global-error.tsx        (nuevo)
│  ├─ (dashboard)/            layout con sidebar + error.tsx (nuevo)
│  │  ├─ contratos/  [id]/  [id]/editar  nuevo  importar-chat
│  │  ├─ documentos/ [documentId]      (menú nuevo, vista de carpetas)
│  │  ├─ pss/  logistica/  treasury/  correos/
│  │  ├─ usuarios/  listas/            (solo admin)
│  │  └─ sourcing/  industrial/  export/  bi-dashboard/   (stubs)
│  └─ api/
│     ├─ contratos/…    (CRUD, anular, fijaciones, lotes, ICO, SI, PSS, logística, documentos: subir / enviar / firmar)
│     ├─ forwards/[id]/ liquidar, rollover
│     ├─ pss/bulk · ico-lotes/disponibles · chat-import/parse
│     └─ usuarios · listas · upload · auth
├─ components/
│  ├─ forms/   (28 componentes de dominio)
│  ├─ ui/      (badge, button, card, input, select…)
│  └─ charts/  (fixation-timeline-chart, ranking-bar-chart)
└─ lib/   contract-calculations, contracts, pdf-stamp, pdf-text-search, signature-status,
          mailer, notifications, anthropic, chat-import-demo, document-naming, permissions…
```

## 4. Funcionalidades

### Implementadas
- **Contratos:** crear, editar, anular, lista compacta. Incluye lotes con distribución, historial de `buyerRef`, importación desde chat y badge de PSS por enviar que lleva a `/pss`.
- **Nº ICO por lote:** asignación individual y masiva, con clic derecho en la lista de contratos.
- **Fijaciones NY:** por contrato o por lote, individuales y masivas, con aprobación.
- **Documentos:** menú propio con vista "Por contrato" y "Por tipo", acceso rápido desde Contratos, subida versionada y envío por correo (SMTP).
- **Firma electrónica:** firma manuscrita guardada por usuario; sellado en el PDF en 1 o 2 puntos manuales, o por texto ancla; después de firmar abre la vista previa del documento firmado.
- **PSS:** gestión por contrato y lote, con guía DHL, aprobación e historial archivado.
- **SI y Logística:** SI por lote, etapas con evidencia adjunta y fechas manuales.
- **Treasury:** tabla plana de lotes con buscador (contrato o `buyerRef`) y filtros. Incluye registro de forward y ciclo de vida (liquidar, anticipar, rollover).
- **Transversales:** usuarios y listas administrables, bandeja `/correos` de notificaciones internas, `error.tsx` y `global-error.tsx` (corrigen el salto aleatorio a Dashboard).

### Pendientes
- **Treasury masivo:** existe la tabla plana con buscador, pero no existe `/api/forwards/bulk` ni selección masiva en `forwards-manager`.
- **Aprobador sin enforcement real:** solo `/usuarios` y `/listas` validan el rol en servidor. Las aprobaciones de contrato y fijación no exigen el rol `APROBADOR`.
- **Módulos stub:** Sourcing, Industrial, Export y BI Dashboard solo muestran "por definir".
- **Procesos definidos con el usuario, sin construir** (bloqueados hasta cerrar la fase de definición):
  - Creación automática de contratos desde el grupo de WhatsApp.
  - Monitoreo de Gmail de Lorena (OAuth, descarga automática del PDF y cruce por asunto, cuerpo o contenido del PDF).
  - Correo al cliente armado automáticamente y confirmado por Lorena antes de enviarse.
  - Íconos de estado de firma en Contratos.
  - Rol y pantalla para Diana Salinas (trilladora Pitalito).
  - Solicitud automática de muestras (45 días antes del embarque).
  - Etiqueta con código de barras y escaneo móvil.
  - Un estado de contrato formal para "Lorena aprobó" frente a "borrador desde WhatsApp".
- **Infra:** SMTP y `ANTHROPIC_API_KEY` siguen en modo demo hasta que haya credenciales reales. Falta Google OAuth para Gmail.

### Estado del repo
Hay cambios sin commitear: firma multipunto, menú Documentos, compactación de Contratos, `error.tsx` y `global-error.tsx`. El último commit es `4071766`.
