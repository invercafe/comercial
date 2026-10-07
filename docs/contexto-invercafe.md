# Contexto Invercafe Cerritos — guía para el desarrollo

> **Para Claude Code:** este archivo resume el diseño de procesos core definido con la consultora Gap Close (informes de áreas de oportunidad, ideación y prototipado, y kick-off de tesorería). Úsalo como referencia funcional antes de diseñar o modificar entidades, estados, roles o módulos. Si una decisión de código contradice este documento, señálalo antes de implementarla. Los códigos `FC`, `FE`, `FP`, `HUG`, `HUP` son los identificadores de funcionalidad de los informes; úsalos en commits, issues y comentarios para mantener la trazabilidad.

---

## 1. La empresa

- Invercafe Cerritos S.A.S.: exportadora y comercializadora de café verde especial colombiano.
- Sedes: **Pereira** (administración, comercial, tesorería, exportación) y **Pitalito, Huila** (trilladora: acopio, producción, bodega, calidad). También hay estación de beneficio de café cereza.
- Contabilidad: **Siesa**. No se reemplaza; la herramienta debe integrarse con él.
- Decisión de fondo: software **a la medida**, con IA como parte integral (no adaptar la empresa a un software de mercado).

---

## 2. Principios de diseño

### 2.1 El contrato es la raíz
El **Contrato-PO de venta** es la entrada de casi todos los procesos. De él se desprenden en paralelo: abastecimiento (compra de cereza, pergamino, excelso y suministros), exportación (PSS, instrucción de embarque, planeación, logística), certificados, tesorería (fijación, forward, flujo de caja, pagos) y contabilidad.

**Consecuencia:** el número consecutivo del contrato es la **llave maestra** del negocio. Todo registro de otros módulos debe poder rastrearse hasta un contrato.

### 2.2 Dos tipos de lote (no mezclarlos)
| Concepto | Qué es | Dónde vive | Estado |
|---|---|---|---|
| **Lote de embarque / ICO** | Unidad de despacho asignada a un contrato: Nº ICO, contenedor, puerto, logística | Comercial / Exportación | Existe hoy como `ContractLot` |
| **Lote físico / de inventario** | Café real: compra cereza o pergamino, productor, beneficio, trilla, factor de rendimiento, calidad, costos | Abastecimiento / Industrial | Por construir |

- Un lote físico puede repartirse entre varios lotes de embarque y un embarque puede armarse con varios lotes físicos → relación **muchos a muchos** mediante una tabla de asignación (kilos o sacos asignados).
- La "hoja de vida por lote" (costos de exportación, gastos, comisiones) que pide BI depende de esta relación.
- Recomendación: dejar explícito en el código que `ContractLot` = lote de embarque (comentario en el schema o renombre a `ShipmentLot`), para no confundirlo cuando se construya el lote físico.

### 2.3 Estados derivados, no editados
Mantener la regla actual: los estados se calculan a partir de los datos (fechas, fijaciones aprobadas, etapas con evidencia), no se editan a mano. Excepción explícita: anulación.

### 2.4 Nunca borrar, siempre versionar
Documentos, historiales y registros operativos se archivan (`active=false`) o se versionan. Requisito de los informes: acceso único a documentos con control de versiones y trazabilidad de cambios.

### 2.5 Notificar a los informados
Cada proceso tiene responsables (R), aprobador (A), consultados (C) e informados (I). Al crear o cambiar un registro, el sistema notifica a los roles "I" del proceso (FC5, FE6). Esto exige un modelo de roles por área (ver §4).

---

## 3. Mapa de procesos

### 3.1 Comercialización (origen)

**Definición de condiciones de negocio — café**
- Entrada: requerimiento del cliente + disponibilidad de certificados y libro de ventas.
- Salida: condiciones de venta aprobadas por el cliente.
- R/A: Gerente · I: Administrador Pereira, Tesorería, Asistente de Tesorería, Sostenibilidad, Jefe de Exportación, Auxiliar de Exportación.
- FC1: costos totales y por componente en tiempo real (compra, logística, exportación, financiero).
- FC2: calcular el diferencial integrando precio de bolsa, tasa de cambio y costos.
- FC3: control de disponibilidad de certificados.
- FC4: recibir condiciones vía WhatsApp y crear el registro interno con consecutivo.
- FC5: notificación inmediata a los "I" al crearse el registro.

**Formalización — Contrato-PO de café**
- Entrada: condiciones aprobadas. Salida: contrato-PO firmado + registro completo de la venta.
- R: Jefe de Exportaciones · A: Gerente · I: Administrador Pereira, Tesorería Pereira, Contabilidad, Sostenibilidad, Auxiliar de Exportación, Coordinador de Transporte.
- FC6: enviar o solicitar por correo el contrato/PO para firma, informando el consecutivo.

**Subproductos** (negocio y contrato)
- R: Administrador Pereira · I: Gerentes, Administrador Pitalito.
- FC7: inventario de subproductos en tiempo real.
- FC8: enviar por WhatsApp el contrato para firma (proforma de menos de 1 página) con consecutivo.

Actores de comercialización: ventas (gerentes, broker, cliente); registro de información (Lorena y equipo); consulta (exportación/logística).
Dolor principal: libro de ventas desactualizado.

### 3.2 Abastecimiento (se dispara con el contrato + inventario)
| Proceso | Entrada | Salida | R / A |
|---|---|---|---|
| Compra café cereza | Contrato-PO, inventario, informe compra cereza | Orden de compra interna, inventario | R: Gerente (JFA) |
| Compra pergamino seco | Contrato-PO, inventario, informe de trilla | Orden de compra interna, inventario | R: Buyer · A: Gerente |
| Compra excelso | Contrato-PO, inventario, informe de trilla | Contrato de orden de compra, proyección de sacos | R: Administrador Pereira |
| Suministros (empaque, insumos, precintos) | Contrato-PO, inventario | Orden de compra, pago, inventario | Varios según ítem; precintos A: Gerente |

**Gestión de certificados:** entradas = contrato de venta, cuadro de ventas, factura TC. Reglas: vigencia de certificados, volumen disponible, pago solo con documentos de trazabilidad completos y autorizado por gerencia. Dolores: ventas de certificados sin claridad de proveedor, falta de control de inventario. Deseado: alerta de vencimiento de certificaciones, cruzar necesidades de venta con existencias.

### 3.3 Exportación (se dispara con el contrato)
| Proceso | Entrada | Funcionalidades |
|---|---|---|
| Muestra pre-embarque (PSS) | Contrato-PO | FE1 estado visual de muestra · FE2 solicitud a trilladora **45 días antes** del embarque · FE3 notificar rechazo |
| Instrucción de embarque (SI) | Contrato-PO y/o PSS aprobada | FE4 notificar a abastecimiento para embalajes especiales |
| Planeación de producción | Contrato, provisión de café, PSS, SI | FE5 tablero único de planeación y avance · FE6 alertas por cambios |
| Logística | Reserva naviera, instrucción de trilla | FE7 planeación vs ejecución + confirmación de salida de trilladora |
| Muestra en puerto | Ticket báscula, remisión, guía | FE8 FOB a agencia de aduanas · FE9 aviso a tesorería al emitirse ICO (contribución cafetera) · FE10 factura proforma al registrar peso final · FE11 alertas por resultado |
| Formalización | Certificado repeso y calidad | FE12 acceso de tesorería a documentos (refinanciación) · FE13 actualizar ISF por cambio de zarpe/motonave (destino EE. UU.) · FE14 paquete de documentos finales al cliente · FE15 aviso al cliente por cambio de fechas |

Alertas pedidas: certificación, inventario de empaques, ISF, zarpe, PSS, suministro de embalaje.

### 3.4 Acopio e Industria (trilladora Pitalito)
- Marcación de empaque: FP1 artes con soporte visual · FP2 marcación y conteo físico · FP3 inventario de empaques según salidas.
- Café cereza: FP4 reporte de calidades, cantidades y factores · FP5 entradas, salidas y saldos con **trazabilidad por lote**.
- Recepción y análisis de materia prima: FP6 vincular tiquete de báscula con registro interno · FP7 entradas/salidas vs programación · FP8 alertas por parámetros fuera de objetivo · FP9 rendimiento, mermas y bonificaciones con trazabilidad de cálculos.
- Producción trilladora: FP10 volúmenes por lote en tiempo real · FP11 observaciones de calidad · FP12 existencias de terminado y subproductos · FP13 desviaciones planeado vs real · FP14 tiempos improductivos.
- Calidad: FP15 resultados en línea · FP16 aprobación superior para lotes fuera de especificación · FP17 análisis histórico.
- Despacho: FP18 inspección digital de marcación, empaque y vehículo con fotos.
- Parámetros de regla: humedad, taza, factor de rendimiento, % pasilla, merma, checklist de marcación.
- Integraciones: Siesa (entradas, sobrecostos), Comcaf, software de báscula.

### 3.5 Tesorería — gestión de recursos
- Entrada: negociación de venta, compra de pergamino y **fijación en bolsa**.
- Actividades: forward, flujo de caja y provisión según despachos facturados, apalancamiento, conciliación recursos vs derivados vs despachos, monetización delivery / non-delivery.
- R: Gerente, Tesorería, Asistente y Auxiliar de Tesorería · A: Administrador Pereira · I: Jefe de Exportación.
- HUG1 cuenta de compensación · HUG3 negocios y derivados en una sola base · HUG4 inventario de forwards vs cupos aprobados · HUG5 informe de derivados · HUG6 líneas de crédito con costos · HUG7 flujo de caja multihorizonte con escenarios · HUG9 firma digital y registro interno de derivados · HUG10 costos financieros.

**Pagos:** HUP3 límites de aprobación por rol · HUP4 pagos centralizados · HUP6 costos por cliente y broker · HUP7 checklist de soportes · HUP8 archivo plano para cargue bancario · HUP13 alertas por excesos de pago.
Pago de broker y puertos: comparar factura contra variables del contrato.

### 3.6 BI / Inteligencia operacional
- Salidas: hoja de vida por lote (costos de exportación), provisión de comisiones por lote, rentabilidad por negocio, informe de fijaciones pendientes, informe de documentos vs cobro.
- Alertas: diferencial del fix vs real facturado; diferencias en saldos de producción; validación del comprobante de báscula contra negocio y calidad.

---

## 4. Roles

El modelo actual (ADMIN / VENDEDOR / APROBADOR) no alcanza. Roles que aparecen en los procesos:

- **Gerencia:** Gerente (JFA), Gerente comercial
- **Comercial / Registro:** Jefe de Exportación, Auxiliar de Exportación, registro de ventas
- **Logística:** Coordinador de Transporte
- **Tesorería:** Tesorera, Asistente, Auxiliar, Tesorería Pitalito
- **Administración:** Administrador Pereira, Administrador Pitalito
- **Sostenibilidad:** Director/Gestor de sostenibilidad, Gestor de trazabilidad
- **Contabilidad:** Contador, Auxiliar contable, Revisora fiscal
- **Trilladora:** Jefe de producción, Jefe de bodega, Auxiliar de calidad, Analista de compras, Báscula, Buyer
- **Externos (sin login por ahora):** cliente, broker, agencia de aduanas, transportadora

Requisitos:
- Permisos por rol **validados en servidor** (no solo en UI).
- **Segregación:** quien crea no aprueba el mismo registro.
- **Límite de aprobación por rol** (monto) — HUP3.
- Matriz R/A/C/I por proceso configurable, para alimentar notificaciones.
- Un usuario puede tener más de un rol.

---

## 5. Reglas de negocio confirmadas en los informes

1. Forward non-delivery: **máximo 15% por semana** para no incurrir en riesgo cambiario. Registrar tasa objetivo cuando aplique.
2. Solicitud de muestra pre-embarque a la trilladora **45 días antes** del embarque programado.
3. Al emitirse el ICO → aviso a tesorería para pago de contribución cafetera.
4. Factura proforma al registrar el peso final del embarque.
5. Pago de certificados solo con documentos de trazabilidad completos y autorización de gerencia.
6. Lotes fuera de especificación requieren aprobación de un superior.
7. Alerta si el diferencial fijado difiere del real facturado.
8. Pago de broker/puertos: validar factura contra condiciones del contrato.

---

## 6. Integraciones

| Sistema | Uso | Prioridad |
|---|---|---|
| Siesa | Contabilidad, entradas de producción, pagos | Alta (definir llaves: NIT, consecutivo, códigos) |
| WhatsApp | Registro de negocios (FC4), contratos de subproductos (FC8) | Alta |
| Gmail / SMTP | Envío de contratos, monitoreo de respuestas | Alta |
| Banco | Archivo plano de pagos (HUP8) | Media |
| Software de báscula / Comcaf | Tiquetes y comprobantes | Media (módulo Industrial) |
| Agencia de aduanas, naviera, ISF | Valor FOB, reservas, notificaciones | Media |

---

## 7. Gobierno de datos

- Diccionario de datos y **llaves maestras** por proceso.
- Clientes, brokers, proveedores y productores como **entidades** (NIT, código Siesa, país, contactos), no como texto en listas.
- Validaciones automáticas y auditoría de cambios (quién, cuándo, qué).
- Seguridad por rol y respaldo cifrado.
- Antes de producción multiusuario (Pereira + Pitalito): migrar de SQLite a Postgres con respaldo automático.

---

## 8. Estado actual vs informes (octubre 2026)

| Área | Cubierto | Falta |
|---|---|---|
| Contrato-PO | Registro, edición, anulación, lotes, historial buyerRef, importación desde chat, envío y firma (FC6) | FC1/FC2 costeo y diferencial; confirmar que el contrato guarde el diferencial pactado; FC3 certificados; FC4 automático; FC7/FC8 subproductos |
| Fijaciones / forwards | Fijación con aprobación, forward con liquidación y rollover (HUG3) | Regla 15% semanal; tasa objetivo; cupos (HUG4); flujo de caja (HUG7); masivo |
| Exportación | PSS (FE1), SI, etapas logísticas con evidencia | FE2 automático, FE3, FE4–FE15 |
| Documentos | Versionado, vista por contrato y por tipo | Firma de contratos de derivados (HUG9) |
| Roles | Usuarios y listas administrables | Roles por área, enforcement en servidor, segregación, límites |
| Abastecimiento, Industrial, BI | — | Stubs |

---

## 9. Prioridades sugeridas

1. **Commit** de los cambios pendientes.
2. **Enforcement de aprobaciones:** rol validado en servidor + creador ≠ aprobador.
3. **Modelo de roles por área** y matriz R/A/C/I para notificaciones.
4. **Clientes y brokers como entidades maestras** con llaves para Siesa.
5. **Documentar `ContractLot` como lote de embarque** y diseñar (sin construir aún) el lote físico y la tabla de asignación.
6. Reglas de tesorería: 15% semanal non-delivery, tasa objetivo.
7. Diferencial y costeo en el contrato (FC1/FC2), reutilizando la lógica de la calculadora de diferencial existente.
8. Automatizaciones ya definidas: WhatsApp → contrato, Gmail, PSS a 45 días.
9. Migración a Postgres antes de producción.

## 10. Decisiones abiertas

- Estado formal "borrador desde WhatsApp" vs "aprobado por registro".
- Límites de aprobación por rol (montos).
- Llaves de integración con Siesa.
- Subproductos: ¿mismo modelo de contrato o entidad propia?
