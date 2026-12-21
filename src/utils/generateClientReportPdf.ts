import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function buildClientReportPdf(): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Top Header Banner (Dark Slate + Amber Accent)
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 42, 'F');
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(0, 42, pageWidth, 2.5, 'F');

  // Badge
  doc.setFillColor(245, 158, 11);
  doc.roundedRect(margin, 8, 82, 6, 1.5, 1.5, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('INFORME TECNICO OFICIAL - RONDAS 1, 2 Y 3', margin + 3, 12.2);

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Informe de Ajustes y Correcciones - Prueba Alpha Taxi Amigo', margin, 22);

  // Metadata row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    'Cliente: Taxi Amigo   |   Estado: Correcciones Completadas y Verificadas (Ronda 1 + Ronda 2 + Ronda 3)',
    margin,
    29
  );
  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(
    'Proyecto: Plataforma de Despacho Central, PWA Conductor & Panel Administrativo Multi-Sucursal (Supabase Realtime)',
    margin,
    35.5
  );

  y = 52;

  const drawSectionHeader = (title: string, bgRgb: [number, number, number] = [15, 23, 42]) => {
    checkPageBreak(14);
    doc.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
    doc.roundedRect(margin, y, contentWidth, 8.5, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(title, margin + 4, y + 5.7);
    y += 12.5;
  };

  const drawCard = (
    title: string,
    badge: string,
    badgeColor: [number, number, number],
    items: { label?: string; text: string }[]
  ) => {
    // Estimate height first
    doc.setFontSize(8.8);
    let estimatedH = 12;
    const processedItems: { label?: string; lines: string[] }[] = [];

    for (const item of items) {
      const prefix = item.label ? `${item.label} ` : '';
      const lines = doc.splitTextToSize(`${prefix}${item.text}`, contentWidth - 10);
      processedItems.push({ label: item.label, lines });
      estimatedH += lines.length * 4.2 + 2;
    }

    checkPageBreak(estimatedH + 4);

    // Card Background & Border
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(margin, y, contentWidth, estimatedH, 2, 2, 'FD');

    // Left accent strip
    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.rect(margin, y + 1.5, 1.8, estimatedH - 3, 'F');

    // Card Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 5, y + 6.5);

    // Status Badge on right
    const badgeWidth = doc.getTextWidth(badge) + 6;
    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.roundedRect(margin + contentWidth - badgeWidth - 4, y + 2.5, badgeWidth, 5.2, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.2);
    doc.text(badge, margin + contentWidth - badgeWidth - 1, y + 6.1);

    let innerY = y + 12;
    for (const pItem of processedItems) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(51, 65, 85); // slate-700

      for (let i = 0; i < pItem.lines.length; i++) {
        const lineText = pItem.lines[i];
        if (i === 0 && pItem.label) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(pItem.label, margin + 5, innerY);
          const labelW = doc.getTextWidth(`${pItem.label} `);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(51, 65, 85);
          const restOfFirstLine = lineText.substring(pItem.label.length).trimStart();
          doc.text(restOfFirstLine, margin + 5 + labelW, innerY);
        } else {
          doc.text(lineText, margin + 5, innerY);
        }
        innerY += 4.2;
      }
      innerY += 1.6;
    }

    y += estimatedH + 4;
  };

  // Executive Summary
  drawSectionHeader('1. Resumen Ejecutivo');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(
    'A partir de las observaciones recopiladas en las tres rondas de retroalimentacion de la Prueba Alpha (Ronda 1, Ronda 2 y Ronda 3 - "Lista de Verificacion y Comentarios"), se ejecutaron las correcciones de interfaz, estabilidad de sincronizacion Realtime PC <-> Celular, separacion real multi-sucursal y ajuste manual de ubicacion GPS. Este informe consolida todas las soluciones implementadas.',
    contentWidth
  );
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.5 + 4;

  // SECTION 2: RONDA 3 (Newest fixes highlighted first)
  drawSectionHeader('2. Ronda 3 de Pruebas ("Lista de Verificacion y Comentarios" - 5 Puntos)', [5, 150, 105]);

  drawCard(
    'Punto 1: Limite de Sugerencias de Domicilios Frecuentes (Al Coincidir 7+ Digitos)',
    'UX CALL CENTER',
    [5, 150, 105],
    [
      {
        label: 'Pregunta del Cliente:',
        text: 'Que sucede si al escribir 7 digitos coinciden 30 telefonos distintos en el directorio? La lista no debe saturar ni empujar el formulario de despacho.',
      },
      {
        label: 'Solucion Implementada:',
        text: 'La caja de sugerencias se acoto a un maximo de 4 domicilios visibles dentro de un recuadro con altura fija y scroll interno suave (ordenados por mayor frecuencia de uso). Cada fila muestra ahora la direccion y el telefono exacto del cliente; si hay mas de 4 coincidencias, aparece el boton "Ver todos los domicilios en el Directorio".',
      },
    ]
  );

  drawCard(
    'Punto 2: Recuadro Flotante de Mensajes en Pantalla del Chofer con Boton "LEIDO"',
    'PWA CONDUCTOR',
    [2, 132, 199],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'Los mensajes desde la central solo aparecian en el icono superior de la bandeja; el chofer necesita un recuadro visible en pantalla principal con boton para confirmar lectura.',
      },
      {
        label: 'Solucion Implementada:',
        text: 'Se creo una tarjeta flotante sobre el mapa del conductor que aparece automaticamente para todos los mensajes directos al chofer y todos los avisos generales urgentes. Incluye boton tactil grande "LEIDO" (>=48px) que sincroniza is_read = true en Supabase, cierra el aviso y conserva el historial en la bandeja. Cede prioridad automaticamente si entra una oferta de viaje de 20s.',
      },
    ]
  );

  drawCard(
    'Punto 3: Separacion Real de Unidades por Sucursal (Perfil Maestro Multi-Sucursal)',
    'MULTI-SUCURSAL',
    [217, 119, 6],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'Al cambiar entre Xalapa, Veracruz y Puebla en el Perfil Maestro seguian apareciendo las mismas unidades.',
      },
      {
        label: 'Solucion Implementada:',
        text: 'Se distribuyo la flota demo con coordenadas reales por ciudad: Xalapa (Eco-10153, Eco-14), Veracruz (Eco-01, Eco-07) y Puebla (Eco-22, Eco-33). El mapa (FleetMap), Call Center y Administracion aplican filtro estricto por sucursal con desplazamiento automatico del mapa (flyTo) y selector de Sucursal / Plaza al registrar o editar conductores.',
      },
    ]
  );

  drawCard(
    'Punto 4: Boton Interactivo "Ajustar Pin GPS" en Mapa Editable',
    'PRECISION GPS',
    [124, 58, 237],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'OpenStreetMap puede fallar por algunos metros en calles locales; se requiere ajustar manualmente el pin en el mapa tanto al capturar llamadas como en domicilios guardados.',
      },
      {
        label: 'Solucion Implementada:',
        text: 'Se integro el boton "Ajustar Pin GPS" junto a la direccion de origen y el boton "Ajustar Pin" en cada fila del Directorio Telefonico. Abre un mapa Leaflet interactivo con pin arrastrable, clic en cualquier calle, visualizacion de latitud/longitud exacta y guardado permanente de las coordenadas para el conductor.',
      },
    ]
  );

  drawCard(
    'Punto 5: Correccion Definitiva de Alerta de Viaje en Vivo (PC -> Motorola Moto e20)',
    'REALTIME CRITICO',
    [220, 38, 38],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'Los mensajes si llegaban al celular fisico, pero al asignar manualmente un servicio a Eco-10153 desde la PC no sonaba la alarma ni abria el modal de 20 segundos en el telefono.',
      },
      {
        label: 'Causa Raiz y Solucion Triple Capa:',
        text: '(1) Se elimino el reinicio del canal taxi-amigo-realtime al cambiar el estado del chofer manteniendolo conectado con referencias estables (useRef). (2) Se unifico la creacion y asignacion directa en una sola operacion atomica hacia Supabase. (3) Se sumo envio WebSocket broadcast instantaneo (dispatch:assigned) mas respaldo ligero cada 4 segundos en el celular para resistir suspensiones de red en Android 11 Go. No requiere nueva migracion SQL.',
      },
    ]
  );

  // SECTION 3: RONDA 2
  drawSectionHeader('3. Historial de Correcciones Ronda 2 ("PRUEBA Y COMENTARIOS N 2")', [180, 83, 9]); // amber-700

  drawCard(
    'A. Impacto del Proyecto Supabase en Pausa y Sincronizacion Realtime PC <-> Celular (Pruebas 2 y 3)',
    'SUPABASE REALTIME',
    [37, 99, 235],
    [
      {
        label: 'Observacion (Pruebas 2 y 3):',
        text: 'En la Prueba 2 el cliente dio de alta en su PC al conductor Luis Alan Rodriguez (Eco-10153, Tel. 228 1590922, Chevrolet BEAT 2021) y al intentar loguearse desde el telefono fisico Motorola Moto e20 recibio "No se encontro ningun conductor registrado con el Eco 10153". En la Prueba 3 el despacho manual funciono entre pestanas de la misma PC pero no sono en el telefono fisico.',
      },
      {
        label: 'Causa Raiz (Supabase en Pausa):',
        text: 'Durante las pruebas, el proyecto de Supabase se encontraba en estado de PAUSA por inactividad. Cuando Supabase esta pausado, la aplicacion opera en Modo Respaldo Local (localStorage del navegador), cuya memoria pertenece exclusivamente a la PC y no puede ser leida por un celular externo.',
      },
      {
        label: 'Solucion 1 (Sincronizacion Cloud + Realtime):',
        text: 'Se conectaron las tablas public.drivers, public.services y public.internal_messages mediante canales Supabase Realtime (postgres_changes). Con Supabase activo, cualquier alta de conductor en PC, recarga, bloqueo o despacho manual se transmite en menos de 1 segundo por Internet al celular del chofer, disparando la sirena satelital y el cronometro de 20 segundos.',
      },
      {
        label: 'Solucion 2 (Pre-carga Oficial de Eco-10153):',
        text: 'Se incorporo de forma nativa en la base inicial a la unidad Eco-10153 (Luis Alan Rodriguez | Tel. 228 1590922 | Chevrolet BEAT 2021 Placas A-311-TY | 7 dias de saldo | PIN 1234) para que pueda iniciar sesion desde cualquier celular de inmediato.',
      },
    ]
  );

  drawCard(
    'B.1 Prueba 1: Instalacion de Icono PWA en Motorola Moto e20 (Android 11 Go Edition - 2.0 GB RAM)',
    'EXPLICACION SO + UI',
    [5, 150, 105],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'En el telefono Motorola Moto e20 con Android 11 (2 GB RAM), no aparecio un banner automatico de instalacion y en el menu de Chrome figura "Agregar a la pantalla principal".',
      },
      {
        label: 'Explicacion del Sistema Operativo (No es error de la App):',
        text: 'El Motorola Moto e20 cuenta con 2.0 GB de RAM y opera con Android 11 (Go Edition). Por diseno de Google en Android Go, Chrome desactiva los avisos emergentes automaticos (beforeinstallprompt) para ahorrar memoria RAM y utiliza la opcion "Agregar a la pantalla principal" dentro del menu de 3 puntos (esquina superior derecha de Chrome) para colocar el icono oficial de Taxi Amigo en el escritorio.',
      },
      {
        label: 'Mejora Implementada en la App:',
        text: 'El boton interno "Instalar App" ahora permanece SIEMPRE VISIBLE en la barra superior y en el menu del conductor, y al tocarlo abre una guia visual paso a paso especifica para telefonos Android 11 Go (Motorola Moto e20) y iPhone.',
      },
    ]
  );

  drawCard(
    'B.2 Prueba 4: Columna "Ruta Satelital / Ver Ruta" en el Historial de Viajes',
    'CACHE ACTUALIZADO v3',
    [5, 150, 105],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'En la captura enviada de la tabla "Historico General de Viajes", solo se observaban 6 columnas y no aparecia el boton "Ver Ruta".',
      },
      {
        label: 'Explicacion y Solucion:',
        text: 'La 7a columna ("Ruta Satelital") y el boton "Ver Ruta" ya estaban programados, pero el navegador de la PC mostraba la version en cache del Service Worker anterior (taxi-amigo-v1). Se actualizo el Service Worker a taxi-amigo-v3 para purgar automaticamente la cache antigua.',
      },
      {
        label: 'Donde encontrarlo:',
        text: 'Ir a la pestana superior "Administracion & Saldo" -> sub-pestana "Historial de Servicios" -> en la 7a columna a la derecha ("Ruta Satelital") hacer clic en el boton ambar "Ver Ruta" sobre los folios AM-4815 o AM-4816.',
      },
    ]
  );

  drawCard(
    'B.3 Prueba 5 (Parte 2): Ubicacion del "Perfil Maestro Multi-Sucursal" y "Mensaje a Chofer" en Mapa',
    'MEJORA VISUAL DIRECTA',
    [5, 150, 105],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'El cliente reporto no visualizar el Perfil Maestro ni el boton para enviar mensaje al chofer al tocar la unidad en el mapa (en su captura se observa la burbuja blanca sobre la Unidad Eco-10153).',
      },
      {
        label: 'Solucion 1 (Boton DENTRO de la Burbuja Blanca del Mapa):',
        text: 'Anteriormente el boton estaba en la barra oscura inferior del mapa. Ahora se integro un boton azul destacado "Enviar Mensaje a Chofer" DIRECTAMENTE DENTRO de la burbuja blanca emergente al tocar cualquier taxi en el mapa.',
      },
      {
        label: 'Solucion 2 (Barra Visible de Perfil Maestro Multi-Sucursal):',
        text: 'Se hizo siempre visible el selector de sucursales en el encabezado superior y ademas se agrego una barra dedicada de ancho completo arriba del Call Center con botones directos: "Todas (Perfil Maestro)", "Xalapa (XAL)", "Veracruz (VER)" y "Puebla (PUE)".',
      },
    ]
  );

  drawCard(
    'C. Prueba 5 (Parte 1): Umbral de 7 Digitos en Autocompletado de Directorio Telefonico',
    'AJUSTE TECNICO APLICADO',
    [217, 119, 6],
    [
      {
        label: 'Observacion del Cliente:',
        text: 'El autocompletado de domicilios frecuentes se activaba desde los primeros digitos (ej. 22815), lo cual en una ciudad donde todos los telefonos inician con la misma clave LADA de 3 digitos (228 en Xalapa) desplegaria cientos de numeros antes de terminar de escribir.',
      },
      {
        label: 'Solucion Implementada:',
        text: 'Se configuro el disparador automatico para que SOLO despliegue sugerencias cuando el operador haya capturado al menos 7 digitos numericos (cleanClientPhone.length >= 7), es decir, superada la LADA (3 digitos) + 4 digitos locales. Mientras escribe entre 1 y 6 digitos aparece un indicador discreto de LADA detectada, y el boton manual "Ver Domicilios" permanece disponible en todo momento.',
      },
    ]
  );

  // SECTION 4: RONDA 1 RESUMEN
  drawSectionHeader('4. Resumen de Correcciones Previas (Ronda 1 - Puntos 1 al 7)');

  drawCard(
    'Puntos 1 al 4: Iconos PNG Android 11, Asignacion Manual con Alarma, Login Flexible y Bloqueo por Saldo 0',
    'VERIFICADO RONDA 1',
    [15, 23, 42],
    [
      {
        label: '1. Iconos PNG PWA (/icon-192.png y /icon-512.png):',
        text: 'Se reemplazaron iconos SVG por mapas de bits PNG oficiales con soporte maskable y apple-touch-icon para compatibilidad con instaladores WebAPK en Android 11 o inferiores.',
      },
      {
        label: '2. Asignacion Manual y Sirena Satelital:',
        text: 'Se anadio selector directo de unidad tanto en el formulario de captura de llamada como en cada tarjeta de la Cola de Pendientes, disparando la sirena (playTripAlert) y el cronometro de 20 segundos.',
      },
      {
        label: '3. Login Flexible de Economico + PIN:',
        text: 'El buscador limpia prefijos ("Eco-", "Unidad", "#") permitiendo ingresar solo "10153", "14" o "07" con PIN personal (por defecto 1234).',
      },
      {
        label: '4. Pantalla Roja de Unidad Bloqueada por Saldo Vencido (Eco-07):',
        text: 'Al ingresar con una unidad con 0 dias de saldo (ej. Eco-07), despliega la alerta roja de alta visibilidad "UNIDAD BLOQUEADA POR SALDO VENCIDO (0 DIAS)" con boton de acceso a recargas.',
      },
    ]
  );

  drawCard(
    'Puntos 5 al 7: Turnos Personalizados, Trazado de Ruta GPS, Radio Directo y Multi-Sucursal',
    'VERIFICADO RONDA 1',
    [15, 23, 42],
    [
      {
        label: '5. Turnos Personalizados de Operadores:',
        text: 'Se habilito la opcion de horario "Personalizado" con campo de texto libre en el catalogo de operadores de Call Center.',
      },
      {
        label: '6. Trazado de Ruta Satelital (GPS Route Trace):',
        text: 'Modal interactivo Leaflet (ServiceRouteModal) con marcadores de Origen (A), Destino (B), polilinea GPS del recorrido y ficha tecnica del viaje.',
      },
      {
        label: '7. Mensaje Radio Directo, Directorio Historico y Perfil Maestro:',
        text: 'Transmision de mensajes privados a cabina desde el mapa, boton "Ver Domicilios" por telefono del cliente y filtro global multi-sucursal (Todas, Xalapa, Veracruz, Puebla).',
      },
    ]
  );

  // SECTION 5: VERIFICATION TABLE
  drawSectionHeader('5. Tabla Resumen de Verificacion (Rondas 1, 2 y 3)');

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Punto Reportado', 'Ronda / Modulo', 'Estado', 'Solucion / Explicacion Implementada']],
    body: [
      [
        'R3-1: Limite sugerencias con 7+ digitos',
        'Ronda 3 / Call Center',
        'RESUELTO',
        'Maximo 4 visibles con scroll interno, telefono por fila y boton "Ver todos" al directorio.',
      ],
      [
        'R3-2: Recuadro flotante con boton LEIDO',
        'Ronda 3 / PWA Chofer',
        'RESUELTO',
        'Tarjeta flotante automatica para mensajes directos y urgentes con acuse de lectura en Supabase.',
      ],
      [
        'R3-3: Separacion de flota por Sucursal',
        'Ronda 3 / Perfil Maestro',
        'RESUELTO',
        'Unidades separadas en Xalapa (10153, 14), Veracruz (01, 07) y Puebla (22, 33) con filtro estricto y flyTo.',
      ],
      [
        'R3-4: Ajustador manual de Pin GPS',
        'Ronda 3 / Mapa Call Center',
        'RESUELTO',
        'Boton "Ajustar Pin GPS" en origen y en cada domicilio del directorio telefonico con pin arrastrable.',
      ],
      [
        'R3-5: Alerta viaje en vivo PC -> Moto e20',
        'Ronda 3 / Realtime',
        'RESUELTO',
        'Canal Realtime estable + despacho atomico + broadcast instantaneo + respaldo movil cada 4s.',
      ],
      [
        'R2-1: Icono PWA en Moto e20 (Android 11 Go)',
        'Ronda 2 / Comportamiento SO',
        'RESUELTO',
        'Android 11 Go usa "Agregar a la pantalla principal" en el menu de Chrome. Boton permanente "Instalar App".',
      ],
      [
        'R2-2: Alta de Eco-10153 y Login en Celular',
        'Ronda 2 / Supabase Cloud',
        'RESUELTO',
        'Eco-10153 (Luis Alan Rodriguez) pre-cargado y sincronizado en la nube con Supabase.',
      ],
      [
        'R2-4: Columna "Ver Ruta" en Historial',
        'Ronda 2 / Cache SW v3',
        'RESUELTO',
        'Service Worker actualizado para purgar cache antigua y mostrar 7a columna "Ruta Satelital / Ver Ruta".',
      ],
      [
        'R2-5: Autocompletado 7 digitos + Mensaje en Mapa',
        'Ronda 2 / Call Center',
        'RESUELTO',
        'Filtro a partir de 7 digitos (evita LADA) y boton "Enviar Mensaje a Chofer" dentro de la burbuja blanca.',
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.1,
    },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: 'bold' },
      1: { cellWidth: 32 },
      2: { cellWidth: 20, fontStyle: 'bold', textColor: [5, 150, 105], halign: 'center' },
      3: { cellWidth: 'auto' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // SECTION 6: STEP BY STEP RE-TEST GUIDE (RONDA 3)
  drawSectionHeader('6. Guia Paso a Paso para Re-Test del Cliente (Ronda 3)', [5, 150, 105]);

  const steps = [
    {
      label: 'Paso 1. Alerta de Viaje en Vivo (PC -> Moto e20):',
      text: 'En el celular ingresar con Eco 10153 (PIN 1234) y confirmar estado Disponible. En la PC despachar un servicio eligiendo directamente a Eco-10153: debe sonar la sirena y aparecer el modal de 20 segundos en segundos. (No requiere nueva migracion SQL).',
    },
    {
      label: 'Paso 2. Tarjeta Flotante con Boton LEIDO:',
      text: 'Desde el mapa del Call Center tocar la unidad 10153, pulsar "Enviar Mensaje a Chofer" y enviar un aviso. Verificar que aparece la tarjeta flotante sobre el mapa del celular y se cierra al pulsar LEIDO.',
    },
    {
      label: 'Paso 3. Perfil Maestro Multi-Sucursal:',
      text: 'Alternar entre Todas (Perfil Maestro), Xalapa, Veracruz y Puebla en la barra superior. Comprobar que el mapa viaja a cada ciudad y filtra exclusivamente sus unidades (Xalapa: 10153 y 14; Veracruz: 01 y 07; Puebla: 22 y 33).',
    },
    {
      label: 'Paso 4. Ajustar Pin GPS en Mapa:',
      text: 'Pulsar "Ajustar Pin GPS" junto a la direccion de origen (o abrir "Ver Domicilios" y pulsar "Ajustar Pin" en cualquier fila), arrastrar el marcador a la esquina exacta y confirmar.',
    },
    {
      label: 'Paso 5. Sugerencias Acotadas (7+ Digitos):',
      text: 'Escribir un telefono de 7 o mas digitos en Call Center y verificar que la lista mantiene un maximo de 4 filas visibles con scroll interno, telefono en cada renglon y boton "Ver todos" cuando haya mas coincidencias.',
    },
  ];

  drawCard('Lista de Verificacion Rapida para el Cliente (Ronda 3)', 'GUIA RE-TEST', [5, 150, 105], steps);

  // Page Numbers & Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Taxi Amigo - Informe Oficial de Ajustes y Correcciones (Prueba Alpha Rondas 1, 2 y 3)',
      margin,
      pageHeight - 6.5
    );
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin - 22, pageHeight - 6.5);
  }

  return doc;
}

export function downloadClientReportPdf(): void {
  const doc = buildClientReportPdf();
  doc.save('INFORME_AJUSTES_PRUEBA_ALPHA_TAXI_AMIGO.pdf');
}

export function buildRonda3TestPlanPdf(): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 17) {
      doc.addPage();
      y = 16;
    }
  };

  // Top Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 42, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 42, pageWidth, 2.5, 'F');

  // Badge
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(margin, 8, 86, 6, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('REPORTE DE AJUSTES RONDA 3 + PLAN DE PRUEBAS', margin + 3, 12.1);

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text('Taxi Amigo - Reporte de Ajustes y Plan de Pruebas (Ronda 3)', margin, 22);

  // Subtitle / Meta
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'Referencia: Lista de Verificacion y Comentarios (5 Puntos)   |   Estado: 100% Implementado y Verificado',
    margin,
    29
  );
  doc.setTextColor(251, 191, 36);
  doc.text(
    'Supabase: Activo (sin nueva migracion SQL requerida)   |   Cache PWA actualizada: taxi-amigo-v4',
    margin,
    35.5
  );

  y = 51;

  const drawSectionHeader = (title: string, bgRgb: [number, number, number] = [15, 23, 42]) => {
    checkPageBreak(13);
    doc.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(title, margin + 4, y + 5.4);
    y += 11.5;
  };

  const drawCard = (
    title: string,
    badge: string,
    badgeColor: [number, number, number],
    items: { label?: string; text: string }[]
  ) => {
    doc.setFontSize(8.5);
    let estimatedH = 11.5;
    const processedItems: { label?: string; lines: string[] }[] = [];

    for (const item of items) {
      const prefix = item.label ? `${item.label} ` : '';
      const lines = doc.splitTextToSize(`${prefix}${item.text}`, contentWidth - 10);
      processedItems.push({ label: item.label, lines });
      estimatedH += lines.length * 4 + 1.8;
    }

    checkPageBreak(estimatedH + 3.5);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, estimatedH, 2, 2, 'FD');

    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.rect(margin, y + 1.5, 1.8, estimatedH - 3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 5, y + 6.3);

    const badgeWidth = doc.getTextWidth(badge) + 5.5;
    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.roundedRect(margin + contentWidth - badgeWidth - 3.5, y + 2.3, badgeWidth, 5, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text(badge, margin + contentWidth - badgeWidth - 0.8, y + 5.8);

    let innerY = y + 11.5;
    for (const pItem of processedItems) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(51, 65, 85);

      for (let i = 0; i < pItem.lines.length; i++) {
        const lineText = pItem.lines[i];
        if (i === 0 && pItem.label) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(pItem.label, margin + 5, innerY);
          const labelW = doc.getTextWidth(`${pItem.label} `);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(51, 65, 85);
          const rest = lineText.substring(pItem.label.length).trimStart();
          doc.text(rest, margin + 5 + labelW, innerY);
        } else {
          doc.text(lineText, margin + 5, innerY);
        }
        innerY += 4;
      }
      innerY += 1.4;
    }

    y += estimatedH + 3.5;
  };

  // SECTION 1: EXECUTIVE SUMMARY
  drawSectionHeader('1. Resumen Ejecutivo y Notas de Despliegue');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  const intro = doc.splitTextToSize(
    'Este documento resume los 5 ajustes realizados a partir de la "Lista de Verificacion y Comentarios" (Ronda 3) e incluye el Plan de Pruebas paso a paso para validacion en campo entre la PC de Call Center y el telefono fisico del conductor (Motorola Moto e20). No se requiere ejecutar ninguna nueva migracion SQL en Supabase; el Service Worker fue actualizado a taxi-amigo-v4 para renovar automaticamente la cache en PC y moviles.',
    contentWidth
  );
  doc.text(intro, margin, y);
  y += intro.length * 4.3 + 4;

  // SECTION 2: THE 5 FIXES
  drawSectionHeader('2. Detalle de los 5 Ajustes Implementados', [5, 150, 105]);

  drawCard(
    '1. Limite de Sugerencias Telefonicas al Coincidir 7+ Digitos',
    'CALL CENTER',
    [5, 150, 105],
    [
      {
        label: 'Observacion:',
        text: 'Que ocurre si al capturar 7 digitos coinciden 30 numeros diferentes? El listado no debe desbordar ni empujar el formulario.',
      },
      {
        label: 'Ajuste Realizado:',
        text: 'Se acoto la caja de sugerencias a un maximo de 4 domicilios visibles dentro de un recuadro de altura fija con scroll interno (ordenado por mayor uso). Cada fila muestra el telefono exacto del cliente y, si existen mas de 4 coincidencias, se habilita el boton "Ver todos los domicilios en el Directorio".',
      },
    ]
  );

  drawCard(
    '2. Recuadro Flotante de Mensajes en Pantalla del Chofer con Boton "LEIDO"',
    'PWA CONDUCTOR',
    [2, 132, 199],
    [
      {
        label: 'Observacion:',
        text: 'Los mensajes llegaban al icono superior de la bandeja, pero el conductor debe verlos en un recuadro flotante sobre su pantalla principal y confirmar lectura.',
      },
      {
        label: 'Ajuste Realizado:',
        text: 'Se implemento una tarjeta flotante sobre el mapa del chofer que aparece automaticamente para todos los mensajes directos al conductor y todos los avisos generales urgentes. Incluye boton grande "LEIDO" (>=48px) que sincroniza is_read = true en Supabase y conserva copia en la bandeja. Cede prioridad automaticamente si entra una oferta de viaje de 20s.',
      },
    ]
  );

  drawCard(
    '3. Separacion Real de Unidades por Sucursal (Perfil Maestro Multi-Sucursal)',
    'MULTI-SUCURSAL',
    [217, 119, 6],
    [
      {
        label: 'Observacion:',
        text: 'Al alternar entre Xalapa, Veracruz y Puebla en el Perfil Maestro, seguian apareciendo las mismas unidades.',
      },
      {
        label: 'Ajuste Realizado:',
        text: 'Se distribuyo la flotilla demo con coordenadas reales por plaza: Xalapa (Eco-10153, Eco-14), Veracruz (Eco-01, Eco-07) y Puebla (Eco-22, Eco-33). El mapa, Call Center y Administracion aplican filtro estricto por sucursal con desplazamiento automatico del mapa (flyTo) y selector de Sucursal al registrar o editar conductores.',
      },
    ]
  );

  drawCard(
    '4. Ajustador Interactivo de Pin GPS en Mapa Editable',
    'PRECISION GPS',
    [124, 58, 237],
    [
      {
        label: 'Observacion:',
        text: 'OpenStreetMap puede presentar variaciones en calles locales; se requiere ajustar manualmente el pin en el mapa tanto al capturar llamadas como en domicilios guardados.',
      },
      {
        label: 'Ajuste Realizado:',
        text: 'Se agrego el boton "Ajustar Pin GPS" junto a la direccion de origen y el boton "Ajustar Pin" en cada fila del Directorio de Domicilios del Telefono. Abre un mapa Leaflet interactivo donde el operador arrastra o hace clic en el punto exacto, valida Lat/Lng y guarda las coordenadas corregidas para el conductor.',
      },
    ]
  );

  drawCard(
    '5. Correccion Definitiva de Alerta de Viaje en Vivo (PC -> Moto e20)',
    'REALTIME CRITICO',
    [220, 38, 38],
    [
      {
        label: 'Observacion:',
        text: 'Los mensajes llegaban al celular fisico, pero al asignar manualmente un viaje a Eco-10153 desde la PC no sonaba la alarma ni aparecia el modal de 20 segundos.',
      },
      {
        label: 'Ajuste Realizado (Triple Capa):',
        text: '(1) Se elimino el reinicio del canal taxi-amigo-realtime al cambiar el estado del chofer manteniendolo conectado con referencias estables (useRef). (2) Se unifico la creacion y asignacion directa en una escritura atomica hacia Supabase. (3) Se sumo envio WebSocket broadcast instantaneo (dispatch:assigned) mas respaldo ligero cada 4 segundos en el celular para resistir ahorros de bateria en Android 11 Go.',
      },
    ]
  );

  // SECTION 3: DEMO FLEET BY BRANCH
  drawSectionHeader('3. Distribucion de Flotilla Demo por Sucursal (Datos para Pruebas)', [180, 83, 9]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Sucursal / Plaza', 'Codigo', 'Unidades (Eco)', 'Conductores', 'Estado / PIN']],
    body: [
      ['Xalapa (Matriz)', 'XAL', 'Eco-10153, Eco-14', 'Luis Alan Rodriguez, Carlos Mendoza', 'Activos · PIN 1234'],
      ['Veracruz Puerto', 'VER', 'Eco-01, Eco-07', 'Roberto Sanchez, Javier Ortiz', '01 Activo / 07 Saldo 0 · PIN 1234'],
      ['Puebla Angelopolis', 'PUE', 'Eco-22, Eco-33', 'Miguel Angel Torres, Fernando Herrera', 'Activos · PIN 1234'],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 32 },
      3: { cellWidth: 54 },
      4: { cellWidth: 'auto' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // SECTION 4: DETAILED TEST PLAN (QA CHECKLIST)
  drawSectionHeader('4. Plan de Pruebas de Validacion para el Cliente (QA Checklist)', [15, 23, 42]);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  const precondText = doc.splitTextToSize(
    'Precondiciones: (1) En la PC recargar con Ctrl+F5 y verificar el indicador verde "Supabase". (2) En el telefono fisico (Moto e20) recargar la PWA, iniciar sesion con Eco 10153 y PIN 1234, confirmar boton verde "Disponible" y subir el volumen del dispositivo.',
    contentWidth
  );
  checkPageBreak(15);
  doc.text(precondText, margin, y);
  y += precondText.length * 4 + 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['ID', 'Caso de Prueba', 'Pasos de Ejecucion', 'Resultado Esperado', 'Check']],
    body: [
      [
        'P-01',
        'Limite sugerencias (7+ digitos)',
        '1. En Call Center escribir 5 digitos (ej. 22815).\n2. Completar a 7+ digitos (ej. 2281590).\n3. Revisar caja de sugerencias.',
        'No despliega con <7 digitos. Con 7+ muestra max 4 filas con scroll interno, telefono por fila y boton "Ver todos" si hay >4.',
        '[ ] OK\n[ ] Obs',
      ],
      [
        'P-02',
        'Mensaje flotante con boton LEIDO',
        '1. En el mapa PC (Xalapa) tocar Eco-10153.\n2. Pulsar "Enviar Mensaje a Chofer" en burbuja blanca y enviar.\n3. Revisar celular y pulsar LEIDO.',
        'En 1-3s aparece tarjeta flotante sobre el mapa del celular. Al pulsar LEIDO se cierra y queda copia en bandeja Mensajes.',
        '[ ] OK\n[ ] Obs',
      ],
      [
        'P-03',
        'Separacion por Sucursal (Perfil Maestro)',
        '1. Alternar en barra superior: Xalapa -> Veracruz -> Puebla -> Todas.\n2. Ir a Admin -> Nuevo Conductor y revisar campo Sucursal.',
        'El mapa viaja a cada ciudad mostrando solo sus unidades (XAL: 10153/14, VER: 01/07, PUE: 22/33). Nuevo Conductor incluye Sucursal.',
        '[ ] OK\n[ ] Obs',
      ],
      [
        'P-04',
        'Ajustador de Pin GPS (Origen y Directorio)',
        '1. En Call Center pulsar "Ajustar Pin GPS", mover el pin y confirmar.\n2. Abrir "Ver Domicilios", pulsar "Ajustar Pin" en una fila, mover y confirmar.',
        'Abre mapa Leaflet con pin arrastrable y Lat/Lng. Al confirmar guarda la ubicacion exacta y muestra confirmacion.',
        '[ ] OK\n[ ] Obs',
      ],
      [
        'P-05',
        'Alerta de viaje en vivo (PC -> Moto e20)',
        '1. Con Eco-10153 Disponible en celular, crear servicio en PC.\n2. Elegir "Asignar directamente a Eco-10153" y despachar.\n3. Aceptar en el celular.',
        'Suena sirena, vibra y abre modal de 20 segundos en el Moto e20. Al aceptar cambia a En Camino y se sincroniza con la PC.',
        '[ ] OK\n[ ] Obs',
      ],
      [
        'P-06',
        'Prioridad viaje sobre mensaje flotante',
        '1. Dejar un mensaje flotante visible sin cerrar en el celular.\n2. Despachar un viaje a Eco-10153 desde la PC.',
        'El modal de 20s del viaje toma prioridad total y oculta temporalmente la tarjeta del mensaje para no estorbar la aceptacion.',
        '[ ] OK\n[ ] Obs',
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 11, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 28, fontStyle: 'bold' },
      2: { cellWidth: 56 },
      3: { cellWidth: 71 },
      4: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // SECTION 5: SIGN-OFF BOX
  checkPageBreak(34);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(margin, y, contentWidth, 28, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('5. Registro de Validacion y Observaciones del Cliente', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(
    'Fecha de prueba: _____ / _____ / 2026      Dispositivo movil: Motorola Moto e20 / ______________________',
    margin + 4,
    y + 12.5
  );
  doc.text(
    'Dictamen:   [ ] Aprobado para siguiente fase      [ ] Aprobado con observaciones menores',
    margin + 4,
    y + 18.5
  );
  doc.text(
    'Comentarios / Firma: _______________________________________________________________________________',
    margin + 4,
    y + 24.5
  );

  // Footer with page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Taxi Amigo - Reporte de Ajustes Ronda 3 y Plan de Pruebas de Validacion',
      margin,
      pageHeight - 6.5
    );
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin - 20, pageHeight - 6.5);
  }

  return doc;
}

export function downloadRonda3TestPlanPdf(): void {
  const doc = buildRonda3TestPlanPdf();
  doc.save('REPORTE_AJUSTES_RONDA3_Y_PLAN_DE_PRUEBAS_TAXI_AMIGO.pdf');
}

export function buildObservaciones3ReportPdf(): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 17) {
      doc.addPage();
      y = 16;
    }
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 40, pageWidth, 2.5, 'F');

  doc.setFillColor(16, 185, 129);
  doc.roundedRect(margin, 7.5, 92, 6, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('CIERRE OBSERVACIONES 3 - AJUSTES MENORES + PRUEBAS', margin + 3, 11.6);

  doc.setFontSize(14);
  doc.text('Taxi Amigo - Reporte de Ajustes (Observaciones 3)', margin, 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'Ajustes menores aplicados sin agregar funciones fuera de alcance   |   Supabase activo (sin migracion SQL)',
    margin,
    28.5
  );
  doc.setTextColor(251, 191, 36);
  doc.text(
    'Cache PWA renovada: taxi-amigo-v5   |   Incluye aclaraciones de alcance y plan rapido de verificacion',
    margin,
    34.5
  );

  y = 49;

  const drawSectionHeader = (title: string, bgRgb: [number, number, number] = [15, 23, 42]) => {
    checkPageBreak(13);
    doc.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(title, margin + 4, y + 5.4);
    y += 11.5;
  };

  const drawCard = (
    title: string,
    badge: string,
    badgeColor: [number, number, number],
    items: { label?: string; text: string }[]
  ) => {
    doc.setFontSize(8.4);
    let estimatedH = 11.5;
    const processedItems: { label?: string; lines: string[] }[] = [];

    for (const item of items) {
      const prefix = item.label ? `${item.label} ` : '';
      const lines = doc.splitTextToSize(`${prefix}${item.text}`, contentWidth - 10);
      processedItems.push({ label: item.label, lines });
      estimatedH += lines.length * 4 + 1.8;
    }

    checkPageBreak(estimatedH + 3.5);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, estimatedH, 2, 2, 'FD');

    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.rect(margin, y + 1.5, 1.8, estimatedH - 3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 5, y + 6.2);

    const badgeWidth = doc.getTextWidth(badge) + 5.5;
    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.roundedRect(margin + contentWidth - badgeWidth - 3.5, y + 2.2, badgeWidth, 5, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(6.9);
    doc.text(badge, margin + contentWidth - badgeWidth - 0.8, y + 5.7);

    let innerY = y + 11.2;
    for (const pItem of processedItems) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(51, 65, 85);

      for (let i = 0; i < pItem.lines.length; i++) {
        const lineText = pItem.lines[i];
        if (i === 0 && pItem.label) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(pItem.label, margin + 5, innerY);
          const labelW = doc.getTextWidth(`${pItem.label} `);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(51, 65, 85);
          const rest = lineText.substring(pItem.label.length).trimStart();
          doc.text(rest, margin + 5 + labelW, innerY);
        } else {
          doc.text(lineText, margin + 5, innerY);
        }
        innerY += 4;
      }
      innerY += 1.3;
    }

    y += estimatedH + 3.5;
  };

  drawSectionHeader('1. Ajustes Menores Aplicados (Observaciones 3)', [5, 150, 105]);

  drawCard(
    '1. Tono Continuo Tipo Alarma en Oferta de Viaje (Paso 1)',
    'AJUSTE AUDIO',
    [5, 150, 105],
    [
      {
        label: 'Observacion:',
        text: 'La alerta llegaba correctamente pero el sonido era corto y podia pasar desapercibido al conducir.',
      },
      {
        label: 'Solucion:',
        text: 'Se implemento un tono continuo tipo alarma con vibracion durante los 20 segundos de la oferta, que se corta al instante cuando el conductor pulsa Aceptar, Rechazar o vence el temporizador.',
      },
    ]
  );

  drawCard(
    '2. Anclaje Exacto del Pin GPS al Hacer Zoom con Rueda (Paso 4)',
    'CORRECCION BUG',
    [124, 58, 237],
    [
      {
        label: 'Observacion:',
        text: 'Al hacer zoom con la rueda del mouse en el ajustador de Pin GPS, el marcador parecia desplazarse de la calle.',
      },
      {
        label: 'Solucion:',
        text: 'Se elimino el desplazamiento CSS duplicado sobre el ancla de Leaflet. Ahora la punta del pin permanece clavada exactamente en las mismas coordenadas en cualquier nivel de zoom.',
      },
    ]
  );

  drawCard(
    '3. Botones LIBRE / OCUPADO, Cambio de Color y Bloqueo de Viajes',
    'PWA + DESPACHO',
    [217, 119, 6],
    [
      {
        label: 'Observacion:',
        text: 'Las etiquetas "Fuera de Servicio / Desconectar" eran confusas, la unidad no cambiaba de color y seguia recibiendo viajes.',
      },
      {
        label: 'Solucion:',
        text: 'Se cambiaron los botones a LIBRE (verde) y OCUPADO (rojo), cambiando tambien el color de la ficha y del circulo de la unidad en los mapas. Cuando la unidad esta en OCUPADO queda bloqueada para despacho automatico, manual/directo y recepcion en la app hasta volver a ponerse LIBRE.',
      },
    ]
  );

  drawCard(
    '4. Alerta SOS en Vivo hacia la Central / Operadora (PC)',
    'SOS REALTIME',
    [220, 38, 38],
    [
      {
        label: 'Observacion:',
        text: 'Al activar SOS desde el celular, la alerta no notificaba en vivo a la Central de la operadora y mostraba direccion fija de CDMX.',
      },
      {
        label: 'Solucion:',
        text: 'Se conecto el boton SOS al canal Supabase Realtime (sos:alert / sos:resolved). Ahora suena sirena en la PC, aparece un banner rojo "ALERTA SOS EN VIVO" arriba del Call Center con boton a Monitor SOS y muestra las coordenadas GPS y plaza reales del conductor. Los avisos a otras unidades solo ocurren si la operadora decide despachar apoyo.',
      },
    ]
  );

  drawCard(
    '5. Inicializacion Limpia del Taximetro Digital al Abordar',
    'CORRECCION BUG',
    [2, 132, 199],
    [
      {
        label: 'Observacion:',
        text: 'El taximetro arrancaba inflado sobre la tarifa estimada y con tiempo/distancia pre-cargados (02:00 / 2.4 km).',
      },
      {
        label: 'Solucion:',
        text: 'Se corrigio para iniciar en 00:00, 0.00 km y tarifa minima base ($35 MXN) con incremento gradual realista. La formula final (banderazo/km o tarifa fija) queda pendiente de definir en reunion, como sugirio el cliente.',
      },
    ]
  );

  drawSectionHeader('2. Aclaraciones de Alcance (Sin Desarrollo Fuera de Fase)', [180, 83, 9]);

  drawCard(
    'Puntos Fuera de Ajustes Menores (Para Evaluacion en Siguiente Etapa)',
    'ALCANCE',
    [180, 83, 9],
    [
      {
        label: 'Alta y Baja de Sucursales (Paso 3):',
        text: 'Las 3 plazas (Xalapa, Veracruz y Puebla) estan configuradas para esta fase. Un modulo administrativo autogestionable para crear/eliminar sucursales constituye una nueva funcion y puede cotizarse/agendarse en la siguiente etapa.',
      },
      {
        label: 'Motor Configurable de Tarifas de Taximetro:',
        text: 'Se deja abierto a la platica con el cliente para acordar si operaran con tarifa fija por zona o taximetro por banderazo/km antes de desarrollar configuradores adicionales.',
      },
    ]
  );

  drawSectionHeader('3. Plan Rapido de Verificacion (Re-Test)', [15, 23, 42]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['ID', 'Que Probar', 'Resultado Esperado', 'Check']],
    body: [
      [
        'V-01',
        'Despachar viaje desde PC a Eco-10153 (LIBRE).',
        'Suena alarma continua tipo ringtone y se corta al instante al pulsar Aceptar o Rechazar.',
        '[ ] OK',
      ],
      [
        'V-02',
        'Abrir "Ajustar Pin GPS", ubicar esquina y usar rueda del mouse para zoom +/-.',
        'El pin permanece fijo sobre la misma calle sin deslizarse.',
        '[ ] OK',
      ],
      [
        'V-03',
        'En celular pulsar OCUPADO (rojo) e intentar asignar viaje desde PC.',
        'Boton y circulo 10153 cambian a ROJO; Call Center bloquea asignacion [OCUPADO] hasta volver a LIBRE (verde).',
        '[ ] OK',
      ],
      [
        'V-04',
        'En celular pulsar SOS -> Si, enviar SOS ahora con PC abierta en Call Center.',
        'Suena sirena en PC, aparece banner rojo ALERTA SOS EN VIVO con ubicacion real y se abre en Monitor SOS.',
        '[ ] OK',
      ],
      [
        'V-05',
        'Aceptar viaje en celular y pulsar "Llegue al origen (Abordar)".',
        'Taximetro inicia limpio en 00:00, 0.00 km y $35 MXN base.',
        '[ ] OK',
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.9,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 12, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 62 },
      2: { cellWidth: 92 },
      3: { cellWidth: 18, fontStyle: 'bold', halign: 'center' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Taxi Amigo - Reporte de Ajustes Menores (Observaciones 3) y Verificacion',
      margin,
      pageHeight - 6.5
    );
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin - 20, pageHeight - 6.5);
  }

  return doc;
}

export function downloadObservaciones3ReportPdf(): void {
  const doc = buildObservaciones3ReportPdf();
  doc.save('REPORTE_AJUSTES_OBSERVACIONES_3_TAXI_AMIGO.pdf');
}
