# Reporte de Ajustes Menores (Observaciones 3) y Respuestas de Alcance — Taxi Amigo

**Cliente:** Taxi Amigo  
**Referencia:** *OBSERVACIONES 3 TAXI AMIGO*  
**Estado:** Ajustes Menores Completados y Verificados  
**Base de Datos (Supabase):** Activa *(no requiere nueva migración SQL)* · Caché PWA: `taxi-amigo-v5`  

---

## 1. Resumen de Validaciones Aprobadas por el Cliente
* **Paso 1 (Alerta de Viaje en Vivo PC → Moto e20):** Aprobada (se aplicó ajuste de tono continuo).
* **Paso 2 (Tarjeta Flotante con Botón `LEÍDO` y Buzón):** 100% Aprobada.
* **Paso 3 (Filtrado Perfil Maestro Multi-Sucursal):** 100% Aprobada (duda sobre alta/baja respondida abajo).
* **Paso 4 (Ajustador de Pin GPS):** Funcional (se corrigió el desplazamiento visual al hacer zoom con la rueda).
* **Paso 5 (Sugerencias Acotadas 7+ Dígitos):** 100% Aprobada.

---

## 2. Ajustes Menores y Correcciones Aplicadas

### 1. Tono de Alerta Continuo Tipo Alarma (Paso 1)
* **Observación:** El sonido anterior era corto como notificación de WhatsApp y podía pasar desapercibido al manejar.
* **Ajuste:** Se implementó una **alarma continua repetitiva con vibración** durante los 20 segundos de la oferta de viaje, que **se corta de inmediato** al pulsar **Aceptar**, **Rechazar** o al agotarse el tiempo.

### 2. Anclaje Exacto del Pin GPS al Hacer Zoom con Rueda (Paso 4)
* **Observación:** Al usar la rueda del mouse para hacer zoom en el mapa *Ajustar Pin GPS*, el pin se desplazaba visualmente de la calle.
* **Ajuste:** Se eliminó el doble desplazamiento CSS del marcador (`transform: translate(-50%, -100%)` duplicado sobre `iconAnchor` de Leaflet). Ahora la punta del pin permanece clavada exactamente en las mismas coordenadas en cualquier nivel de zoom.

### 3. Botones `LIBRE` / `OCUPADO`, Cambio de Color y Bloqueo de Viajes (App Conductor)
* **Observación:** La etiqueta *"Fuera de Servicio / Desconectar"* resultaba confusa, el color de la unidad no cambiaba y la unidad seguía recibiendo viajes estando fuera de servicio.
* **Ajuste:**
  * Se cambiaron los botones a **`LIBRE` (Verde)** y **`OCUPADO` (Rojo)** con cambio de color inmediato tanto en los botones, en la ficha de la unidad en encabezado, como en el **círculo de la unidad en el mapa** (conductor y Call Center).
  * Se bloqueó la recepción de servicios cuando la unidad está en **`OCUPADO`**: tanto el despacho automático, la asignación manual/directa en Call Center (se muestran deshabilitadas con etiqueta `[OCUPADO]`) como la app móvil impiden enviar o recibir viajes hasta que el chofer vuelva a ponerse **`LIBRE`**.

### 4. Alerta SOS en Vivo hacia la Central / Operadora (App Conductor → PC)
* **Observación:** Al presionar SOS en el celular, la alerta no notificaba en vivo a la Central de la operadora y mostraba una dirección fija de CDMX.
* **Ajuste:**
  * Se conectó el botón SOS al canal en tiempo real de Supabase (`sos:alert` / `sos:resolved`) para que, al activarse en el celular, **la PC de Call Center y Monitor SOS reciban la alerta en segundos**, suene la sirena de emergencia, se muestre un **banner rojo de Alerta SOS en Vivo** en la parte superior del Call Center con botón directo a *Monitor SOS*, y se utilicen las coordenadas GPS y plaza reales del conductor.
  * Los avisos a otras unidades (como Eco-14) solo ocurren cuando la operadora decide manualmente pulsar *"Despachar apoyo"* desde el Monitor SOS.

### 5. Corrección Inicial del Taxímetro Digital en Vivo (App Conductor)
* **Observación:** Al subir pasajero, el taxímetro arrancaba ya en `02:00`, `2.4 km` y sobre la tarifa estimada (`$75`) subiendo muy rápido.
* **Ajuste Menor:** Se corrigió la inicialización para que arranque limpio en **`00:00`**, **`0.00 km`** y una tarifa mínima base de referencia (**`$35 MXN`**) con incremento gradual realista. Tal como sugirió el cliente, la fórmula definitiva (banderazo, costo por kilómetro/minuto o tarifa fija por zona) queda abierta para acordarse en reunión antes de desarrollar un motor de tarifas.

---

## 3. Aclaración de Alcance (Puntos que NO requieren desarrollo en esta fase)

* **Gestión (Alta / Eliminación) de Sucursales (Paso 3):**  
  Actualmente las 3 plazas (**Xalapa, Veracruz y Puebla**) están configuradas para la operación y validación de esta fase. Un módulo administrativo autogestionable para crear, editar o dar de baja sucursales con sus polígonos/coordenadas corresponde a una **nueva función** fuera de ajustes menores, y podrá evaluarse/agendarse para la siguiente etapa del proyecto.
* **Configuración Avanzada de Tarifas del Taxímetro:**  
  Se deja pendiente de platicar con el cliente para definir si operarán con tarifa fija pactada por zona o taxímetro por banderazo/distancia antes de construir configuradores adicionales.

---

## 4. Plan Rápido de Verificación (Re-Test)

| Caso | Qué Probar | Resultado Esperado | Check |
| :---: | :--- | :--- | :---: |
| **V-01** | Despachar viaje desde PC a `Eco-10153` (`LIBRE`). | Suena **alarma continua tipo ringtone** y se corta instantáneamente al pulsar *Aceptar* o *Rechazar*. | `[ ] OK` |
| **V-02** | Abrir *Ajustar Pin GPS*, ubicar una esquina y girar la rueda del mouse para hacer zoom +/-. | El pin permanece fijo exactamente sobre la misma calle sin deslizarse. | `[ ] OK` |
| **V-03** | En el celular pulsar **`OCUPADO`** (rojo) y luego intentar asignar viaje desde PC. | El botón y el círculo `10153` en el mapa cambian a **ROJO**; en Call Center aparece `[OCUPADO]` deshabilitado y no permite despacharle viajes hasta volver a **`LIBRE`** (verde). | `[ ] OK` |
| **V-04** | En el celular pulsar **SOS → Sí, enviar SOS ahora** con la PC abierta en Call Center. | En la PC suena la sirena, aparece el **banner rojo ALERTA SOS EN VIVO** en Call Center con ubicación real y se refleja en *Monitor SOS*. | `[ ] OK` |
| **V-05** | Aceptar un viaje en el celular y pulsar *"Llegué al origen (Abordar)"*. | El taxímetro inicia en **`00:00`**, **`0.00 km`** y **`$35 MXN`** base (sin arrancar inflado sobre la tarifa estimada). | `[ ] OK` |

---
*Documento emitido por el equipo de ingeniería de Taxi Amigo — Cierre de Observaciones 3.*
