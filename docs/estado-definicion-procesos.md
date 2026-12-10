# Estado de la definición de procesos (actualizado 2026-12-10)

> **Para Claude Code y colaboradores:** este documento recoge las decisiones de proceso tomadas con el dueño del negocio, con personas reales. Complementa `docs/contexto-invercafe.md` (diseño genérico por cargos, de Gap Close). **Donde ambos difieran, manda este documento**, y el dueño debe actualizar el otro al cerrar la fase.
>
> **Regla vigente:** no se construyen las automatizaciones descritas aquí hasta que el dueño (Juan Felipe) diga que la fase de definición terminó. Antes de implementar algo de esta lista, confirma con él.

## Puesta en marcha

```bash
npm install
cp .env.example .env        # completar AUTH_SECRET (el comando para generarlo está en el archivo)
npx prisma migrate dev
npm run seed                # crea un usuario administrador de demostración (ver scripts/seed.ts)
npm run dev
```

Este proyecto usa una versión modificada de Next.js: lee `AGENTS.md` y `node_modules/next/dist/docs/` antes de asumir cómo funciona una API. La base de datos (SQLite), los archivos subidos (`public/uploads`) y `.env` NO están en el repositorio: cada persona trabaja con su propia base de datos de prueba.

## Personas

| Persona | Sede | Rol en el proceso |
|---|---|---|
| Juan Felipe (dueño) | Pereira | Compra materia prima y fija precio. Reporta ventas y fijaciones. Gerencia. |
| Felipe | Pereira | Igual: ventas, compra de materia prima y fijaciones. |
| Lorena | Pereira | Jefa de logística de exportaciones. Completa y aprueba contratos, firma, booking, instrucción de trilla, paquete final. |
| Leydi (= Leidy) | Pereira | Exportación. Recibe SI. Seguimiento de muestras PSS. |
| Karla | Pereira | Exportación. Recibe SI. Coordina transporte. |
| Daniela | Pereira | Tesorería: forwards, facturación en Siesa, pagos a broker y puertos, contribución cafetera, cobros. |
| Emilce | Pereira | Compras y posición. Solo informada; ve el informe de posición. |
| Diana Salinas | Pitalito | Trilladora: despacha muestras PSS, recibe instrucciones de trilla. |
| Manuel | Pitalito | Trilladora: programa. |
| José Fernando | Pitalito | Trilladora: recibe instrucciones de trilla. |
| Laura y Claudia | Por confirmar | Suben evidencias de despacho. |

## Procesos cerrados

1. **Venta / cierre de negocio.** Juan Felipe o Felipe reportan por el grupo de WhatsApp; la herramienta crea el contrato con la información inicial; Lorena completa, ajusta y aprueba.
2. **PSS (muestras pre-embarque).** Se solicita a la trilladora de Pitalito, que la prepara y despacha; la solicitud sale 45 días antes del primer día del mes de embarque. La herramienta genera una etiqueta con código de barras (cliente, calidad, mes de embarque, Nº de contrato/ref. cliente, Nº de lote) para que Diana la imprima. Diana ve una pantalla permanente con las solicitudes. Leydi hace seguimiento a la llegada a Pereira y marca las recibidas. Al escanear con el celular: se abre el registro de envío con fecha del día, Nº de guía y foto o PDF de la guía; con eso se genera el correo automático al cliente.
3. **Firma de contratos.** Labor permanente de Lorena. Se monitorea Gmail; el correo del cliente se cruza con un contrato por asunto, luego cuerpo, luego el contenido del PDF; el PDF se descarga y queda en el contrato esperando a Lorena (visor, selección del punto de firma, firmar y guardar). El correo al cliente lo arma el sistema y **Lorena lo revisa y confirma** (puede agregar CC/BCC/notas). En la lista de contratos, íconos pequeños de estado de firma (cliente / Invercafe / cuál falta). Requiere credenciales OAuth de Google (pendiente).
4. **Fijación de precio NY.** La hacen Juan Felipe o Felipe al comprar la materia prima de un lote (el contrato dice "seller's option to fix"); debe hacerse antes del embarque y antes del first notice day. **No hay aprobación.** Se reporta por WhatsApp; la herramienta registra sola y avisa a Daniela (hacer el forward), Lorena (enterada) y Emilce (informada, ve su informe de posición). La herramienta pasa a ser el libro de ventas (ya no el Excel).
5. **Tesorería / forwards.** Daniela decide y ejecuta sola; el plazo es inmediato. Tiene un tablero exclusivo en tiempo real con avisos de texto que cambian de color cuando entra una fijación nueva, y la herramienta le calcula los montos. Daniela decide liquidar, anticipar o hacer rollover. **Se elimina la regla del 15 % semanal en non-delivery.**
6. **SI y logística.** El cliente envía la SI a los correos de Lorena, Karla o Leydi; quien la reciba registra los datos en el formulario y sube el adjunto a Documentos. Lorena hace el booking y envía la instrucción de trilla (formato prellenado con datos del contrato y la SI) a Manuel, José Fernando, Diana y ella; Manuel programa; Laura y Claudia suben las evidencias de despacho (guías de tránsito, remisión de salida, planilla checklist, registro fotográfico); el equipo export reúne repeso, calidad, BL y otros. "Con documentos" se alcanza cuando están todos los documentos aplicables (cada uno puede marcarse "no aplica", p. ej. fumigación). Alerta 10 días antes del cierre documental y del ETD al equipo export (Karla, Lorena, Leydi); si se atrasa, se avisa al cliente y a tesorería. Repeso y calidad avisan a Daniela y al equipo export.
7. **Cierre y cobro.** Venta nacional: 80 % para autorizar la salida del café de la trilladora y 20 % con repeso y certificado de calidad. Venta FOB: CAD. Daniela factura en Siesa (proforma y final), paga a broker y puertos, y paga la contribución cafetera. Lorena prepara el paquete final al cliente; la herramienta ofrece envío por correo con checklist de documentos (misma lista que "con documentos").

## Decisiones que contradicen `contexto-invercafe.md`

- Se elimina la aprobación de fijaciones.
- Se elimina la regla del 15 % semanal non-delivery.
- Daniela decide los forwards sin aprobador ni límite de monto (riesgo de concentración aceptado; se ofreció un informe mensual de pagos como control, sin decidir).
- "Borrador desde WhatsApp" vs "aprobado": resuelto. El sistema crea el contrato y Lorena lo aprueba.

## Pendientes antes de cerrar la fase

- Quién avisa cuando se emite el ICO.
- Días de alerta del FND (propuesta: 10, a Juan Felipe y Felipe).
- Quién resuelve un mensaje de WhatsApp ambiguo sobre una fijación.
- Si Manuel usa la herramienta o Lorena marca "programado"; dónde están Laura y Claudia.
- **Ventas nacionales:** ¿van en esta herramienta con el mismo número de contrato? ¿Quién confirma el 80 % y autoriza la salida del café? Cambia el modelo: hacen falta tipo de venta y condiciones de pago, hoy inexistentes.
- Último proceso: roles (corregir la tabla de personas, definir si hay más de un "Gerente" y si hay un administrador con vista total).

## Consecuencias para el modelo (cuando se construya)

- Tipo de venta (nacional / FOB) y condiciones de pago en el contrato.
- Lista de documentos requeridos por lote con estados cargado / pendiente / no aplica.
- La SI debe guardar su adjunto en Documentos (hoy lo guarda aparte).
- Roles por área con permisos validados en servidor (hoy solo `/usuarios` y `/listas` lo hacen).
- Tablero de Daniela, informe de posición de Emilce, pantalla de Diana, etiqueta con código de barras, formato de instrucción de trilla.
