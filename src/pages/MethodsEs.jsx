import AccuracyStatus from "../components/AccuracyStatus.jsx";
import { Link } from "react-router-dom";
import { ACCOUNTS_ENABLED, AUTH_GOOGLE_ENABLED } from "../lib/config.js";

// Spanish version of the methods page. Keep in step with Methods.jsx: same sections, same ids.
export default function MethodsEs() {
  return (
    <main className="page prose" lang="es">
      <h1>Cómo funciona este sitio</h1>
      <p className="lede">
        Cada cifra de este sitio proviene de registros públicos oficiales, se calcula de la misma manera para
        cada miembro del Congreso y enlaza a su fuente. Esta página explica cómo.
      </p>

      <h2 id="presenting">Cómo presentamos las cosas</h2>
      <p>
        Las reglas siguientes dicen cómo se organizan y se redactan las páginas. Valen para todas las páginas, de la
        misma manera para todos los partidos y funcionarios, y las reglas editoriales (palabras neutrales, una fuente
        en cada dato, texto de IA identificado) tienen prioridad si alguna vez chocan con ellas.
      </p>
      <ol>
        <li><strong>La respuesta primero.</strong> Una página o sección empieza con lo que pasó, en palabras sencillas, antes de códigos, cifras o nombres de trámites.</li>
        <li><strong>Un voto empieza con la posición del miembro</strong> y un tema en palabras sencillas. El número del proyecto y las palabras del secretario van en una segunda línea.</li>
        <li><strong>Una acción principal por pantalla.</strong> Todo lo demás va bajo un encabezado corto de "Más".</li>
        <li><strong>Unos cuatro elementos a la vez.</strong> El detalle está un toque más adentro, elegido con la misma regla para todos los miembros.</li>
        <li><strong>Palabras sencillas.</strong> Las siglas y los términos legales se explican o se reemplazan la primera vez que aparecen, y las oraciones son cortas (menos de unas 25 palabras). Las páginas en español traducen también las etiquetas del registro (Sí y No, no Yea y Nay), con la versión oficial en inglés a un toque.</li>
        <li><strong>Cada cifra muestra su unidad, una comparación y su denominador</strong>, por ejemplo "29 de 959", con la mediana de la cámara al lado.</li>
        <li><strong>Preguntar antes de contar.</strong> "¿Cómo habría votado?" va antes del resultado, y el resultado es el voto registrado con su enlace. Su respuesta se queda en la página; no se envía ni se guarda.</li>
        <li><strong>Empezar por sus propios funcionarios</strong> una vez que ha buscado su dirección en este dispositivo.</li>
        <li><strong>Cada dato lleva su fuente en la misma línea</strong>, y cada texto de IA lleva una línea sencilla que dice qué es.</li>
        <li><strong>Nunca</strong> urgencia, mensajes de pérdida, presión social ("la mayoría de sus vecinos…"), puntajes o insignias sobre el lector, ni un relato de quién gana o pierde.</li>
        <li><strong>Diseño, extensión, orden y redacción idénticos para todos los partidos.</strong> Las listas van en orden alfabético o por fecha.</li>
        <li><strong>Juzgar los cambios por si lectores reales pueden decir qué pasó</strong>, nunca por clics ni por tiempo en el sitio. Ningún texto mide menos de 14 píxeles y nada se sale de la pantalla; un programa revisa ambas cosas.</li>
      </ol>

      <h3 id="presenting-evidence">La evidencia detrás de las principales, y dónde es más débil</h3>
      <p>
        Solo citamos estudios cuyas páginas abrimos y revisamos. La mayoría son pequeños o se hicieron con otros grupos
        (médicos, estudiantes universitarios), así que son razones para probar un enfoque, no una prueba de que funcione aquí.
        Los estudios y sus páginas están en inglés.
      </p>
      <ul>
        <li>
          <strong>La respuesta primero (1, 2).</strong> Un análisis de 45 237 visitas a páginas encontró que la gente lee cerca del 20 % de las
          palabras de una página web promedio, y como máximo el 28 % (<a href="https://www.nngroup.com/articles/how-little-do-users-read/">Nielsen Norman Group, "How Little Do Users Read?"</a>,
          con datos de Weinreich y colegas, 2008). Eso muestra que los lectores hojean, y por eso la respuesta va arriba.
          No muestra que las páginas con la respuesta primero se entiendan mejor.
        </li>
        <li>
          <strong>Preguntar antes de contar (7).</strong> Una revisión de diez técnicas de estudio calificó la práctica de pruebas, es decir, intentar
          recordar o responder, como de "alta utilidad", y releer, subrayar y resumir como de "baja" (<a href="https://www.psychologicalscience.org/journals/pspi/1529100612453266/">Dunlosky y colegas, 2013, <em>Psychological Science in the Public Interest</em></a>).
          Esos estudios probaron el recuerdo de material que la gente había estudiado; una pregunta de "¿Sí o No?" sobre un proyecto
          se parece, pero no es lo mismo. Otro experimento encontró que la curiosidad por una pregunta predecía qué tan bien se recordaba
          su respuesta una o dos semanas después (<a href="https://pubmed.ncbi.nlm.nih.gov/19619181/">Kang y colegas, 2009, <em>Psychological Science</em></a>).
          Ese estudio fue pequeño, así que tratamos la evidencia sobre la curiosidad como de débil a moderada.
        </li>
        <li>
          <strong>Cifras con denominador (6).</strong> En un estudio con 48 médicos sobre una pregunta de mamografías, el 8 % respondió bien cuando
          el problema se daba en probabilidades y el 46 % cuando se daba en cantidades como "10 de 1000" (<a href="https://pure.mpg.de/pubman/item/item_2102742_6/component/file_2102741/GG_Overcoming_1999.pdf">Gigerenzer y Hoffrage, 1999</a>;
          vea también <a href="https://pubmed.ncbi.nlm.nih.gov/11188724/">Hoffrage y colegas, 2000, <em>Science</em></a>). Los lectores eran médicos y el tema era médico, así que respalda las
          cantidades en lugar de los porcentajes en principio; no lo hemos medido en este sitio.
        </li>
        <li>
          <strong>Una fuente en la misma línea (9).</strong> Los verificadores de datos profesionales comprobaban una afirmación saliendo de la página y buscando
          en otra parte, mientras que los historiadores y los estudiantes de Stanford solían quedarse en ella (10 verificadores, 10 historiadores, 25 estudiantes; <a href="https://purl.stanford.edu/yk133ht8603">Wineburg y McGrew, 2017</a>).
          Un estudio en un curso de educación cívica que enseñó esta "lectura lateral" comparó a 136 estudiantes con 94 que no la recibieron, sin asignación al azar (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8012470">Brodsky y colegas, 2021</a>).
          Estos estudios tratan de cómo los lectores comprueban las cosas. No muestran que un enlace junto a cada dato haga que la gente confíe o entienda más, solo que hace rápida la comprobación.
        </li>
      </ul>
      <p>
        <strong>Dónde no tenemos evidencia verificada.</strong> Para las palabras sencillas (5) existen guías gubernamentales de lenguaje claro, pero las que encontramos no citan
        estudios, así que no afirmamos que la investigación las respalde. Escribimos con sencillez porque un registro que la gente no puede leer no sirve para pedir
        cuentas a nadie. Las reglas de una acción principal (3), unos cuatro elementos (4), empezar por sus funcionarios (8) y juzgar con lectores reales (12) son decisiones de
        diseño que no hemos probado aquí. Las reglas 10 y 11 no son hallazgos: vienen de la regla de neutralidad, que se aplica
        sin importar qué funcione mejor.
      </p>
      <p>
        <strong>Cómo se redactaron estos cambios.</strong> Los redactamos con ayuda de lectores simulados de 16 a 77 años, interpretados por una IA.
        Son suposiciones, no evidencia. La regla 12 es la prueba: preguntar a lectores reales qué pasó en una página y conservar un cambio solo si más de ellos pueden decirlo.
      </p>

      <h2 id="party-line">Tasa de voto con el partido</h2>
      <p>
        Una <strong>votación dividida por partido</strong> es una votación nominal en la que la mayoría de los
        demócratas que votaron y la mayoría de los republicanos que votaron tomaron lados opuestos. Las votaciones
        sin una opción de sí o no, como la verificación de quórum y la elección del Presidente de la Cámara, nunca cuentan.
      </p>
      <p>
        La <strong>tasa de voto con el partido</strong> de un miembro es la proporción de sus votos de sí o no en
        votaciones divididas por partido que coincidió con la mayoría de su propio partido. Las ausencias y los votos
        "present" se excluyen. Los independientes se comparan con el partido con el que se agrupan, según el conjunto
        de datos congress-legislators.
      </p>
      <p>
        Solo se usan las votaciones divididas por partido porque la mayoría de las votaciones del Congreso no se
        disputan por partido; contar todas haría que casi todos los miembros parecieran iguales. Esto sigue el método
        de "unidad partidaria" que los investigadores del Congreso usan desde hace mucho tiempo.
      </p>
      <p>
        Una tasa alta o baja no es un juicio. Describe con qué frecuencia los votos de un miembro coincidieron con la
        mayoría de su partido, nada más. La tasa no se muestra con menos de 20 votaciones divididas por partido.
      </p>

      <h2 id="party-split-list">Votos distintos a los de la mayoría de su partido</h2>
      <p>
        En la página de un miembro, la lista de votos distintos muestra cada votación dividida por partido (definida
        arriba) en la que el miembro votó sí o no al revés de la mayoría de su propio partido. "Mayoría" es el lado
        más numeroso entre los miembros de ese partido que votaron sí o no en esa votación, con el partido tal como
        se registró en ese voto; quien cambió de partido se compara con el partido al que pertenecía en cada fecha.
        Cada fila muestra cómo votaron los miembros de ese partido, por ejemplo "Demócratas: 44 Yea, 3 Nay", y enlaza
        a la votación oficial.
      </p>
      <p>
        Reglas de conteo: la cifra de arriba, "N de M votaciones divididas por partido", usa las mismas votaciones
        que la tasa de voto con el partido, de modo que N más las votaciones que coincidieron con su partido suman M.
        Una votación en la que el miembro figura como Not Voting, Present o cualquier cosa distinta de sí o no no
        cuenta como voto distinto ni forma parte de M; se muestra como un conteo aparte. Los independientes y los
        miembros de otros partidos se comparan con el partido con el que se agrupan (según congress-legislators) o, si
        no hay uno registrado, con el lado del partido con el que votaron más a menudo en esa cámara y Congreso (un
        empate se asigna al lado demócrata). La lista es igual para todos los miembros y se calcula en la base de datos,
        una vez por miembro y Congreso.
      </p>

      <h2>Tasa de votos no emitidos</h2>
      <p>
        La proporción de votaciones nominales de la cámara del miembro, durante su servicio, en las que el secretario
        lo registró como "Not Voting" (no votó). Las ausencias pueden tener muchas causas, como enfermedad, asuntos
        familiares o campañas; los registros no dicen cuál.
      </p>

      <h2>Medianas de la cámara</h2>
      <p>
        Se muestran como contexto: la mitad de los miembros de la cámara está por encima de la mediana y la mitad por
        debajo. Se excluyen los miembros con menos de 50 votaciones en un Congreso. Los delegados y el Comisionado
        Residente solo pueden votar en ciertas votaciones de enmiendas, así que sus cifras no se comparan con la cámara.
      </p>

      <h2 id="medians">Medianas de la cámara en las páginas de los miembros</h2>
      <p>
        Cada cifra de "En resumen" en la página de un miembro muestra la <strong>mediana</strong> a su lado: el
        valor del medio entre los miembros con voto de la misma cámara, de modo que la mitad está por encima y la
        mitad por debajo. Los delegados y el Comisionado Residente no se cuentan y sus páginas no muestran medianas,
        porque no pueden votar en la mayoría de las cuestiones. Un miembro sin registros para una cifra cuenta como cero.
      </p>
      <ul>
        <li><strong>Votaciones nominales con voto y votaciones divididas por partido:</strong> miembros de la cámara en ese Congreso con al menos 50 votaciones nominales, como se describe arriba.</li>
        <li><strong>Proyectos presentados y proyectos que se convirtieron en ley:</strong> miembros que ocuparon un escaño en esa cámara durante al menos 180 días de ese Congreso (contados hasta hoy mientras está en sesión). La cámara es la del proyecto.</li>
        <li><strong>Tiempo en el Congreso y transacciones de acciones:</strong> miembros en el cargo hoy, según su cámara actual. El tiempo cuenta cada período en cualquiera de las cámaras hasta hoy. Las transacciones son las informadas desde 2023.</li>
        <li><strong>Dinero recaudado y donaciones de $200 o menos:</strong> el mismo ciclo y las mismas medianas que la <Link to="/money">tabla de dinero de campaña</Link>. La proporción de donaciones pequeñas es sobre todo lo recaudado.</li>
      </ul>
      <p>Las medianas de proyectos, tiempo y acciones se recalculan cada mañana a partir de la base de datos del sitio (<code>public/data/member-medians.json</code>).</p>

      <h2 id="cosponsorship">Trabajo entre partidos</h2>
      <p>
        Copatrocinar un proyecto es una declaración pública de apoyo, y los miembros a menudo copatrocinan proyectos
        del otro partido. Se muestran dos cifras por Congreso:
      </p>
      <ul className="plain">
        <li><strong>Copatrocinio entre partidos:</strong> de los proyectos que un miembro copatrocinó, la proporción presentada por un miembro del otro partido.</li>
        <li><strong>Apoyo entre partidos:</strong> de los proyectos que un miembro presentó, la proporción que obtuvo al menos un copatrocinador del otro partido.</li>
      </ul>
      <p>
        El partido se toma a la fecha en que se presentó el proyecto (para el patrocinador) o en que se copatrocinó
        (para el copatrocinador); los independientes cuentan con el partido con el que se agrupan. Cuando un miembro
        cambió de partido durante un período, se usa el partido de esa fecha, según las fechas del conjunto de datos
        congress-legislators (las mismas fechas aparecen en la lista de períodos de la página del miembro y junto a los
        nombres en las páginas de proyectos). Los copatrocinios
        retirados no cuentan. Las tasas no se muestran con menos de 20 proyectos copatrocinados o 10 presentados.
        El copatrocinio refleja apoyo a la presentación de un proyecto, no cómo vota el miembro después.
      </p>

      <h2 id="bill-groups">Cómo se agrupan las listas largas de proyectos</h2>
      <p>
        Hay días en que se firman o se envían al Presidente decenas de proyectos a la vez. Los agrupamos con una regla fija,
        igual para todo proyecto, patrocinador y partido. Primero van los aprobados con votación registrada en al menos una
        cámara; después, los aprobados sin ella (a viva voz, o porque nadie se opuso). Al final van los proyectos cuyo título
        oficial en inglés empieza con "To designate", "To name" o "To redesignate", crea una moneda conmemorativa, otorga una
        Medalla de Oro del Congreso o nombra a un miembro ciudadano de la junta del Smithsonian. Dentro de cada grupo el orden
        es alfabético. Los grupos dicen cómo se aprobó un proyecto y qué dice su título. No dicen cuánto importa. Algunos
        proyectos que dan nombres tienen otros títulos y quedan en los dos primeros grupos.
      </p>
      <p>
        A veces el texto de un proyecto se reemplaza al final y pasa a tratar de otra cosa. Cuando el resumen oficial describe
        el texto presentado o el del comité, y una versión posterior tiene más del doble de palabras y más de 200 adicionales,
        retiramos nuestro resumen por IA hasta que el resumen oficial se actualice, y decimos que el texto se reemplazó.
      </p>

      <h2 id="home-lead">El primer elemento de la página de inicio</h2>
      <p>
        Nadie elige el elemento grande que abre "Lo que acaba de pasar". Sale del día más reciente con alguna entrada. Si
        ese día hay varias, va primero la más avanzada en esta lista: un proyecto que se convirtió en ley, una votación
        para anular un veto, un veto, una decisión de la Corte Suprema, una votación para aprobar un proyecto, cualquier
        otra votación final. Los empates se resuelven por la entrada con más proyectos y luego por la más reciente. La
        regla es la misma para cada proyecto, miembro y partido. En la lista de proyectos de un día, los primeros siguen
        la regla de agrupación anterior: primero los que tuvieron votación registrada, en orden alfabético.
      </p>

      <h2 id="earlier-text">Votaciones sobre un texto anterior</h2>
      <p>
        Un mismo número puede llevar dos proyectos distintos. La Cámara aprobó el H.R. 6703 en diciembre de 2025 como "Lower
        Health Care Premiums for All Americans Act". Un año después, el Senado reemplazó su texto por el "America the
        Beautiful Act". Cuando la enmienda de la otra cámara tiene fecha posterior a una votación (versiones "Engrossed
        Amendment" de GovInfo), no contamos esa votación como un voto sobre el proyecto tal como está ahora. Mostramos las
        palabras del secretario sobre lo que se votó y decimos cuándo cambió el texto. La Cámara suele aceptar el texto del Senado mediante una resolución aparte (H.Res.).
        Cuando el título del secretario lo dice, la contamos como el voto de la Cámara. Para el H.R. 6703 fue 408–15.
      </p>

      <h2 id="member-congress">El Congreso de un miembro en una página</h2>
      <p>
        Para cada ley mostramos el último voto final del miembro en que se aprobó. Eso incluye los votos que aceptan la
        versión de la otra cámara. No se cuentan los votos sobre <a href="#earlier-text">un texto anterior</a>. No aparece
        una ley sin votación registrada en su cámara, o aprobada cuando no estaba en el cargo. Los proyectos presentados son
        los que patrocinó, contados por el paso más avanzado. Las reglas son iguales para todos los miembros.
      </p>

      <h2 id="congress-summary">Qué hizo un Congreso</h2>
      <p>
        La <a href="/congress/119?lang=es">página del Congreso</a> cuenta proyectos de ley y resoluciones conjuntas, los que
        pueden convertirse en ley. No incluye las resoluciones simples ni concurrentes, así que sus totales son menores que los
        de la página de Proyectos. "Votación registrada" significa que la Secretaría de la Cámara o el Senado publicó la
        posición de cada miembro al aprobar el proyecto, aceptar los cambios de la otra cámara o anular un veto. Los temas son
        el área única que el Servicio de Investigación del Congreso asigna a cada proyecto. El tiempo hasta ser ley se cuenta
        desde que se presentó ese número de proyecto. Los conteos se rehacen dos veces al día, y durante dos meses después de
        que termina un Congreso.
      </p>

      <h2 id="new-congress">Quiénes integran el nuevo Congreso</h2>
      <p>
        <a href="/new-congress?lang=es">La página del 120.º Congreso</a> usa solo listas oficiales. Los nombres y partidos de la
        Cámara vienen de la lista no oficial de miembros de la Secretaría de la Cámara. Nuestro conteo debe coincidir con los
        totales que imprime la Secretaría; si no, no lo publicamos. Ninguna lista oficial nombra a los 100 senadores antes del
        3 de enero. Los escaños que no estuvieron en la boleta de 2026 muestran a quien los ocupa, según senate.gov. Los senadores nuevos
        vienen de la lista de la galería de prensa del Senado, con el partido que indica la lista de candidatos de la Secretaría.
        Para los reelegidos leemos los resultados de cada estado. Allí, quien ocupa el escaño debe tener la mayor cantidad de votos. Si no podemos leer
        el resultado de un estado, el escaño queda sin nombre y la página lo dice. No usamos proyecciones de medios. "Llegan"
        significa que no estaban en esa cámara a fines de diciembre de 2026, así que incluye a exmiembros que vuelven. "Se van"
        es lo contrario. Desde el 3 de enero, cada nombre se reemplaza por quien ocupa el escaño en nuestro registro
        cuando aparece allí el nuevo mandato.
      </p>

      <h2 id="missed-votes">Votaciones no emitidas</h2>
      <p>
        La página <a href="/missed-votes?lang=es">Votaciones no emitidas</a> muestra a cada miembro de una cámara que
        sirvió en el Congreso actual (o, en California, en la sesión actual). Una votación no emitida es una votación
        nominal celebrada mientras el miembro ocupaba el cargo en la que la secretaría no registró posición. "Presente"
        cuenta como voto. La proporción divide las no emitidas entre las votaciones celebradas mientras el miembro
        ocupaba el cargo. La página abre en orden alfabético; ordenar por cantidad o proporción lo elige el lector. La
        mediana es el miembro del medio de la misma lista. El registro no da los motivos de las ausencias, y la página
        tampoco.
      </p>

      <h2 id="vote-types">Tipos de votación</h2>
      <p>
        Muchas votaciones tratan sobre el procedimiento y no sobre un proyecto en sí, y un "no" en una votación de
        procedimiento no es un "no" al proyecto. Cada votación se clasifica según la redacción del propio secretario:
      </p>
      <ul className="plain">
        <li><strong>Aprobación final:</strong> si aprobar un proyecto o una resolución, o aceptar la versión de la otra cámara. "Dos tercios" indica votaciones de la Cámara con reglas abreviadas, que requieren dos tercios para aprobarse.</li>
        <li><strong>Anulación del veto:</strong> si aprobar un proyecto a pesar del veto del Presidente. Requiere dos tercios.</li>
        <li><strong>Confirmación:</strong> si el Senado confirma a una persona nominada.</li>
        <li><strong>Cloture:</strong> si el Senado termina el debate. Requiere 60 votos para la mayoría de los proyectos y mayoría simple para nominaciones.</li>
        <li><strong>Enmienda:</strong> si cambiar el texto de un proyecto.</li>
        <li><strong>De procedimiento:</strong> cómo procede la cámara, por ejemplo considerar un proyecto, dejarlo de lado (aplazarlo), devolverlo al comité, dejar sin efecto una regla presupuestaria o adoptar una "regla" de la Cámara que fija las condiciones del debate de otro proyecto.</li>
      </ul>
      <p>"Solo votos finales" en la página de un miembro muestra aprobaciones finales, anulaciones de veto y confirmaciones.</p>

      <h2 id="final-votes">Últimos votos finales</h2>
      <p>
        La tarjeta "Últimos votos finales" al inicio de la página de cada miembro enumera los cinco votos más recientes del
        miembro sobre la aprobación final o la adopción en el Congreso actual, del más reciente al más antiguo, cada uno con
        su fecha, la frase que describe para qué era un voto Sí (véase más abajo), el voto registrado del miembro, el resultado
        y el conteo tal como los registró la secretaría, y un enlace a la votación nominal oficial. Una votación cuenta cuando
        la redacción de la pregunta de la propia secretaría la ubica en "Aprobación final" (arriba): aprobar un proyecto o una
        resolución, aceptar la versión de la otra cámara, adoptar una resolución, aprobar un proyecto con suspensión de las
        reglas o anular un veto. Las confirmaciones, el cierre del debate (cloture), las enmiendas, las reglas de la Cámara
        para el debate, las mociones y las elecciones del Presidente de la Cámara no cuentan, así que la tarjeta difiere del
        filtro "Solo votos finales", que también incluye confirmaciones. La regla es la misma para todos los miembros, partidos
        y cámaras. Cuando el miembro no votó, se muestra como se registró ("Not Voting"). Un miembro sin ningún voto así en el
        Congreso actual recibe la misma línea de "no hay votos de aprobación final registrados". La tarjeta no contiene nada
        más: ni dinero de campaña, ni encuestas, ni otras cifras.
      </p>
      <p>
        Junto a cada voto registrado, una frase breve dice qué significó ese voto en ese tipo de votación, por
        ejemplo "Nay · en contra de terminar el debate" o "Yea · devolverlo al comité". Describe solo el
        procedimiento, según el tipo de votación; nunca lo que la votación habría hecho ni por qué un miembro votó así.
      </p>

      <h2 id="vote-sentences">Lo que decidió una votación, en una frase</h2>
      <p>
        Cada votación empieza con una frase, por ejemplo "Votar Sí significaba aprobar H.R. 1. Se aprobó,
        218–214, así que pasa al Senado." Se llena una plantilla fija para ese tipo de votación, usando solo la
        pregunta oficial del secretario, el resultado oficial y el número de la medida; no la escribe una IA y
        no describe el contenido ni los efectos del proyecto. Todas las votaciones del mismo tipo reciben la
        misma redacción, sin importar quién votó.
      </p>
      <p>
        Un umbral de votos se menciona solo cuando lo fijan las reglas (dos tercios para suspender las reglas o
        anular un veto, 60 votos para el cloture sobre legislación, mayoría simple para el cloture sobre
        nominaciones) o cuando lo indica el propio resultado del Senado. "Lo que sigue" se menciona solo cuando
        el tipo de medida lo determina, como un proyecto de la Cámara que pasa al Senado después de que la
        Cámara lo aprueba. Si una pregunta no es de un tipo reconocido, la frase solo da la pregunta y el
        resultado oficiales. La redacción del propio secretario siempre aparece debajo, con enlace a la votación.
      </p>

      <h2 id="vote-pages">Páginas de votaciones</h2>
      <p>
        Cada votación nominal tiene su propia página, con una dirección formada por los cuatro números de la votación:
        la cámara, el Congreso, la sesión y el número de la votación (por ejemplo <code>/vote/senate/119/2/270</code>).
        La página muestra la pregunta, la descripción, el resultado y la mayoría requerida exactamente como los
        publicaron el Secretario de la Cámara o el Senado, la fecha (y la hora, cuando el registro la da), el proyecto
        sobre el que se votó con un enlace, los totales publicados, el conteo por partido y el voto registrado de cada
        miembro, agrupado por voto y luego por partido, con los nombres en orden alfabético. La frase de "lo que decidió
        una votación" es la misma plantilla fija descrita arriba. Los miembros se pueden filtrar por nombre, partido,
        estado y voto, y los miembros mostrados se pueden descargar como hoja de cálculo. El partido y el estado junto
        a cada nombre son los del secretario, a la fecha de la votación. Los enlaces llevan a la página del Secretario
        de la Cámara o de senate.gov para esa votación y al archivo de datos (XML) que lee este sitio.
      </p>
      <p>
        Cuando la mayoría de los demócratas y la mayoría de los republicanos que votaron estuvieron en lados opuestos
        (la regla de votación dividida por partido de arriba), la página lo dice en una línea con los conteos de ambos
        partidos. Nunca nombra a los miembros que votaron distinto de su partido. Nada se resalta.
      </p>
      <p>
        <strong>No se cubre:</strong> las votaciones a viva voz, por consentimiento unánime o en comité no son
        votaciones nominales y no tienen página; ni el Secretario de la Cámara ni el Senado las publican miembro por
        miembro. No se incluyen las votaciones anteriores al 118.º Congreso (2023). Si falta la hora en el registro,
        la página muestra solo la fecha. Los datos se actualizan dos veces al día; una votación puede aparecer unas
        horas después de realizarse, y el secretario puede corregir un registro más tarde.
      </p>
      <p>
        <strong>Citar esta página.</strong> Las páginas de miembros, proyectos y votaciones tienen un botón "Citar esta
        página" que copia una línea: el título de la página, "Civic Atlas", su dirección y "datos al" momento en que se
        actualizaron por última vez los datos de la página (hora de Washington). No enlaza a ningún servicio de archivo.
      </p>

      <h2 id="votes-search">Todas las votaciones nominales (búsqueda)</h2>
      <p>
        La página de votaciones enumera todas las votaciones nominales de la Cámara y el Senado desde enero de 2023, de
        la más reciente a la más antigua, de 50 en 50. Se puede acotar por cámara, Congreso, un rango de fechas (el día
        de la votación en Washington, con ambos extremos incluidos), resultado, área de política y palabras. Todas las
        palabras deben aparecer en la pregunta o la descripción del secretario, en el nombre de la medida tal como lo
        publicó el secretario, o en el título del proyecto sobre el que se votó. El filtro de resultado agrupa las
        palabras del propio secretario con la misma regla que la frase de una línea: "Passed", "Agreed to", "Confirmed"
        y similares de un lado, "Failed", "Rejected" y similares del otro; los resultados que no son ninguno de los dos
        (por ejemplo un veredicto de "Guilty") aparecen solo cuando no se elige resultado. El área de política es el
        término de la Biblioteca del Congreso para el proyecto; las votaciones sin proyecto (nominaciones, procedimiento,
        elecciones del Presidente de la Cámara) no tienen área y desaparecen al elegir una. Cada fila enlaza a la página
        de su votación. La hoja de cálculo contiene las filas cargadas en pantalla.
      </p>

      <h2 id="member-on-bill">Todo lo que hizo un miembro sobre un proyecto</h2>
      <p>
        La página de un miembro sobre un proyecto (a la que se llega desde una votación en su página de votos, desde las
        listas de patrocinador y copatrocinadores y la lista de votaciones de la página del proyecto, o buscando juntos
        un nombre y un número de proyecto, como "Schiff S.J.Res. 221") es una sola lista en orden de fechas, de la más
        antigua a la más reciente. Se arma la misma plantilla para todos los miembros con los mismos registros: la
        presentación del proyecto, sus fechas de remisión e informe de comité (primera fecha en el registro de la
        Biblioteca del Congreso); si el miembro lo patrocinó, cuándo se sumó como copatrocinador y, en su caso, cuándo se
        retiró; sus intervenciones en el pleno sobre el proyecto, con enlace al Registro del Congreso (las mismas de "Sus
        palabras y sus votos": desde el 119.º Congreso, en el debate previo a una votación para aprobar el proyecto, de 100
        palabras o más); y cada votación nominal sobre el proyecto, incluidas enmiendas y mociones de procedimiento, con
        el voto registrado del miembro y un enlace a la página de esa votación. Las filas sobre el proyecto mismo llevan
        la etiqueta "El proyecto"; las filas del propio miembro, "Este miembro". Las filas del mismo día van en un orden
        fijo. Nada se resume y ninguna fila dice si un registro concuerda con otro.
      </p>
      <p>
        <strong>No figura en este registro:</strong> las votaciones a viva voz y las votaciones en comité no se registran
        por nombre, así que no pueden aparecer; la página lo dice en la lista de todos los miembros. Una votación sobre el
        proyecto en la que el miembro no tiene voto registrado (fue en la otra cámara o fuera de su tiempo en el cargo) se
        cuenta en una nota pero no se enumera. Un miembro sin filas propias no tiene nada en estos registros sobre ese
        proyecto; eso no dice nada de lo que hizo en otros lugares.
      </p>

      <h2 id="vote-issues">Votos por tema</h2>
      <p>
        Cada proyecto recibe un área de política de la Biblioteca del Congreso (por ejemplo, "Salud" o "Inmigración"),
        elegida por sus analistas legislativos. Una votación toma el área de política del proyecto votado, incluidas las
        votaciones sobre enmiendas, mociones de procedimiento y reglas para ese proyecto, así que la etiqueta del tipo
        de votación importa al leerlas. Un proyecto amplio, como un presupuesto o un paquete grande, recibe igualmente una
        sola área de política, así que sus votaciones aparecen solo bajo ese tema. Una "regla" de la Cámara que fija las
        condiciones del debate de un proyecto es una resolución aparte con su propia área de política, normalmente "Congreso".
      </p>
      <p>
        Las votaciones sobre nominaciones se agrupan como "Nominaciones". Las votaciones sin proyecto ni persona nominada,
        como la elección del Presidente de la Cámara o mociones sobre el procedimiento, se agrupan como "Otras votaciones".
      </p>

      <h2 id="topics">Temas</h2>
      <p>
        La <a href="/topics?lang=es">página de Temas</a> da a cada área de política de la Biblioteca del Congreso un nombre
        cotidiano. El nombre oficial está en la página de cada tema y en la tabla comparativa. Los temas aparecen en orden
        alfabético por el nombre mostrado; el lector puede elegir más leyes primero. La barra es la parte que le toca al tema
        de todas las leyes de ese Congreso. La ley que se nombra es la más reciente; si varias se convirtieron en ley ese día, la
        primera por orden alfabético. Las leyes que solo dan un nombre, o crean una moneda o medalla (vea <a href="#bill-groups">la
        regla</a>), se cuentan, pero solo se nombran si no hay otra. El gráfico de temas de la página del Congreso no las
        incluye, así que sus números pueden ser menores. Un proyecto sin área de política asignada no está en ningún tema.
      </p>
      <p>
        La página de un tema muestra sus leyes, de la más reciente a la más antigua. "Aprobados por una cámara, no por la
        otra" cuenta los proyectos de ley y resoluciones conjuntas con fecha de aprobación en una sola cámara; la misma idea
        puede haberse convertido en ley dentro de otro proyecto, lo que esta lista no muestra. Las resoluciones simples y
        concurrentes, que no pueden convertirse en ley, van aparte. Las votaciones son las de aprobación final
        (vea <a href="#final-votes">cuáles cuentan</a>), incluidas las que fracasaron. Las votaciones sobre <a href="#earlier-text">un
        texto anterior</a> se omiten y se cuentan en una nota. Cuando la Cámara aceptó el texto del Senado mediante una
        resolución, esa votación aparece en el tema del proyecto.
      </p>

      <h2 id="issues">Los temas que le importan</h2>
      <p>
        La página de temas usa nombres cotidianos, como "Empleo y salarios", para las áreas de política de la
        Biblioteca del Congreso descritas arriba. Cada nombre corresponde a una o dos áreas oficiales (por ejemplo,
        "Medio ambiente y energía" incluye "Protección ambiental" y "Energía"), y la página muestra cuáles bajo cada
        tema. Las áreas sin nombre cotidiano aparecen en "Más temas" con sus nombres oficiales. Los nombres describen
        solo un asunto; no dicen lo que haría un proyecto sobre él.
      </p>
      <p>
        Las cifras de una línea vienen de los registros oficiales, de los últimos 30 días. Un proyecto cuenta como
        que avanzó si en esos días ocurrió un paso de su trámite: informado por un comité, una votación en la Cámara
        o el Senado (aprobado o rechazado), enviado al Presidente, firmado como ley o vetado. Su presentación no
        cuenta. Las votaciones nominales son votos registrados sobre proyectos de esas áreas, como se describe arriba.
        Los proyectos a los que la Biblioteca del Congreso aún no asigna un área no están en ningún tema. Si buscó su
        dirección en este dispositivo, cada votación muestra también cómo votaron sus miembros del Congreso, tal como
        lo registró el secretario. Sus temas elegidos se guardan solo en su dispositivo.
      </p>

      <h2 id="text-versions">Qué cambió entre versiones de un proyecto</h2>
      <p>
        Cada vez que un proyecto avanza un paso, la Oficina de Publicaciones del Gobierno imprime una nueva versión oficial.
        Para cada versión, comparamos su texto completo con el de la versión anterior, sección por sección. Una sección se
        empareja por su título dentro de su título mayor; cuando se cambia el nombre de un título mayor, las secciones cuyo
        título aparece una sola vez en cada versión se siguen emparejando. Una sección cuenta como modificada cuando
        cualquiera de sus palabras cambia (se ignoran los espacios y el estilo de las comillas), así que una corrección de una
        palabra y una reescritura completa cuentan igual, como una sección modificada. Los números de sección se excluyen,
        porque renumerar no cambia nada. Una sección con nuevo título cuenta como una eliminada y una agregada. El texto que se
        cita para insertarlo en leyes existentes pertenece a la sección que lo cita. El texto que un comité tachó se excluye,
        porque ya no forma parte del proyecto.
      </p>
      <p>
        Una "engrossed amendment" solo enumera los cambios que hizo la segunda cámara, así que se muestra pero no se compara;
        la versión final ("enrolled") se compara con la versión anterior a la enmienda. La comparación se calcula, nadie la
        redacta, y dice dónde cambió el texto, no qué efecto tiene un cambio.
      </p>

      <h2 id="record">El historial de un miembro por fecha</h2>
      <p>
        "Historial por fecha" en la página de cada miembro muestra, del más reciente al más antiguo: las votaciones
        nominales con la posición registrada del miembro y la redacción del secretario sobre la pregunta y el resultado;
        los proyectos que presentó; sus proyectos que se convirtieron en ley; y las operaciones bursátiles que declaró,
        con la fecha de la declaración. "Hechos principales" muestra los votos de aprobación final y de confirmación;
        "Todas las votaciones" agrega enmiendas y votos de procedimiento. El historial de cada miembro usa las mismas
        entradas con las mismas palabras, y cada una enlaza a su fuente.
      </p>

      <h2 id="bill-parts">Todas las partes de un proyecto</h2>
      <p>
        La página de un proyecto muestra cada título y sección de su texto oficial más reciente de GovInfo, en orden,
        con el encabezado propio de cada sección y su extensión en palabras, y abre el texto de cualquier sección en el
        mismo lugar. La búsqueda muestra qué secciones mencionan una palabra. Los encabezados y el texto son los del
        proyecto, en inglés. El texto de una ley pública se lee del proyecto aprobado por ambas cámaras, que tiene
        las mismas palabras.
      </p>

      <h2 id="section-summaries">Resúmenes de secciones hechos por IA</h2>
      <p>
        Algunas secciones tienen un resumen breve en lenguaje sencillo, marcado como "Resumen generado por IA", con el
        texto oficial de la sección a un toque. El texto es el registro; el resumen es una ayuda para leerlo. El
        resumen del Servicio de Investigación del Congreso, cuando existe, sigue cerca del inicio de la página del proyecto.
      </p>
      <p>
        Los resúmenes se escriben de antemano con el modelo Claude Haiku de Anthropic, solo a partir del texto de la
        sección y con las mismas instrucciones escritas para todos los proyectos: decir qué hace la sección, quién debe
        o puede hacer qué, y los montos y fechas tal como están impresos; no agregar antecedentes; nunca describir el
        propósito, el efecto ni quién gana o pierde, salvo que el texto lo diga; no usar palabras que juzguen. Luego
        una segunda consulta compara cada resumen con el texto y enumera toda afirmación que el texto no respalde. Un
        resumen señalado se reescribe una vez indicando esos problemas y se vuelve a verificar; si sigue fallando, no
        se muestra. No se resumen las secciones de menos de 40 palabras ni los índices. Cada resumen corresponde a una
        versión del texto, así que una versión nueva recibe resúmenes nuevos. Los resúmenes en español se escriben
        junto con los de inglés y se verifican contra ellos.
      </p>

      <h2 id="bill-summaries">Resúmenes de proyectos en lenguaje sencillo hechos por IA</h2>
      <p>
        Cuando el Servicio de Investigación del Congreso (CRS) ha publicado un resumen de un proyecto, el sitio puede
        mostrar también una versión breve: una oración sobre lo que hace el proyecto y, cuando hace varias cosas
        distintas, hasta cuatro puntos cortos. Aparece como "En pocas palabras" en la página del proyecto, en el
        cuestionario y como una línea bajo el título oficial en las listas, siempre marcada como escrita por IA, con
        el resumen del CRS y el texto oficial a un toque. Los títulos oficiales se muestran tal como se publicaron.
      </p>
      <p>
        Se escriben de antemano con el modelo Claude Haiku de Anthropic, solo a partir del resumen del CRS (la versión
        más reciente que el CRS ha publicado) y con las mismas instrucciones escritas para todos los proyectos:
        palabras sencillas, a un nivel de lectura de octavo grado aproximadamente; quién debe o puede hacer qué, y los
        montos y fechas tal como los indica el resumen del CRS; sin números de sección ni citas legales; sin
        antecedentes ni datos externos; nunca el propósito, la intención, el efecto, el costo ni quién gana o pierde,
        salvo que el propio resumen del CRS lo indique; sin palabras que juzguen. Luego una segunda consulta compara
        cada uno con el resumen del CRS y enumera todo dato agregado, toda omisión que cambie el sentido, toda
        afirmación de intención o impacto, toda palabra que juzgue y toda cita legal. Un resumen señalado se reescribe
        una vez indicando esos problemas y se vuelve a verificar; si sigue fallando, no se muestra. Solo se muestran
        los resúmenes que pasan la verificación. Las versiones en español se escriben junto con las de inglés y se
        verifican contra ellas.
      </p>
      <p>
        Cada resumen está ligado al texto exacto del CRS del que se escribió. Cuando el CRS publica un resumen nuevo
        (por ejemplo, después de que un proyecto se aprueba en una cámara), la versión breve anterior deja de
        mostrarse y se escribe y verifica una nueva. Los proyectos sin resumen del CRS no reciben uno. Incluye: los
        proyectos con votación nominal, los que se convirtieron en ley y los que aparecen en Esta semana, desde el
        118.º Congreso (2023).
      </p>

      <h2 id="simple-summaries">"Explícalo fácil"</h2>
      <p>
        Cuando un proyecto tiene un resumen breve hecho por IA, puede tener también una versión más sencilla: dos o tres
        oraciones cortas con palabras de todos los días, a un nivel de lectura de quinto grado aproximadamente. El botón
        "Explícalo fácil" bajo el resumen, en la página del proyecto y en el cuestionario, la muestra en lugar del
        resumen, y "Mostrar el resumen completo" vuelve a él. Está marcada como "Resumen más sencillo hecho por IA", con
        el resumen del CRS y el texto oficial a un toque.
      </p>
      <p>
        Se escribe por separado, con el mismo modelo Claude Haiku, a partir del mismo resumen del CRS (no del resumen
        breve) y con las mismas instrucciones escritas para todos los proyectos: lo principal que hace el proyecto, en
        orden; quién debe o puede hacer qué, manteniendo "debe" y "puede" como los dice el CRS; cifras, fechas y nombres
        exactamente como los indica el CRS; sin jerga, términos legales ni citas; sin analogías, comparaciones ni
        ejemplos, porque pueden cambiar el sentido o llevar una opinión; y, como en el resumen breve, nunca el propósito,
        la intención, el efecto, el costo ni quién gana o pierde, salvo que el CRS lo indique, y sin palabras que
        juzguen. Una segunda consulta la verifica contra el resumen del CRS. Puede omitir detalles menores, pero cada
        afirmación debe ser fiel al resumen del CRS: la verificación enumera todo dato distinto o agregado, todo cambio
        en quién hace qué o entre "debe" y "puede", toda condición omitida que haga falsa una afirmación, toda analogía
        o comparación, toda afirmación de intención o impacto, toda palabra que juzgue y toda cita, y si el español dice
        lo mismo que el inglés. Una versión señalada se reescribe una vez y se vuelve a verificar; si sigue fallando, no
        se muestra. Solo se muestran las versiones que pasan y, como el resumen breve, solo mientras coinciden con el
        resumen del CRS de la página. Solo la reciben los proyectos con un resumen breve publicado, primero los del
        cuestionario.
      </p>

      <h2 id="floor-statements">Lo que dijo cada lado en el pleno</h2>
      <p>
        Para cada votación registrada para aprobar un proyecto de ley o una resolución conjunta o concurrente (o
        para aceptar la versión de la otra cámara, o para anular un veto), la página del proyecto muestra una
        declaración inicial por partido del debate previo a esa votación, tomada del Registro del Congreso
        (Congressional Record) tal como lo publica la Oficina de Publicaciones del Gobierno en GovInfo. Cada
        declaración aparece completa, tal como se publicó (en inglés), con un enlace a su página del Registro. Los
        miembros pueden revisar sus palabras antes de que se imprima el Registro, y algunas declaraciones fueron
        presentadas por escrito en lugar de pronunciadas; el Registro se muestra tal como se publicó. Se incluye
        desde el 119.º Congreso.
      </p>
      <p>
        <strong>Qué declaración.</strong> La misma regla elige la declaración de cada partido, y nada del contenido,
        el tono o la extensión de una declaración, más allá del mínimo indicado abajo, influye en la elección.
      </p>
      <ul>
        <li>
          <strong>Cámara de Representantes:</strong> el debate es el artículo del Registro en el que se presenta la
          medida y quien preside indica quién "controlará" el tiempo de debate, el día de la votación o hasta 14
          días antes. Los miembros nombrados en la primera de esas frases son los responsables del debate (por lo
          general, el presidente y el miembro de mayor rango de la minoría del comité). Para un partido con un
          responsable del debate, la declaración es la primera de ese responsable en el debate. Para un partido sin
          responsable, es la primera declaración en el debate de un miembro de ese partido.
        </li>
        <li>
          <strong>Senado:</strong> el debate son todas las partes de las páginas del Senado sobre la medida desde 30
          días antes de la votación (o desde el día siguiente a una votación anterior del Senado para aprobarla)
          hasta la votación nominal. Una parte trata sobre la medida cuando su encabezado la nombra (por número, por
          su título o con palabras de su título) o cuando las primeras palabras del orador la citan o la nombran. La
          declaración es la primera de un miembro del partido en ese debate.
        </li>
        <li>
          Una declaración es un turno de palabra con al menos 100 palabras aparte de la forma de dirigirse a quien
          preside y de los trámites (ceder tiempo, solicitudes de consentimiento unánime, mociones, llamadas de
          quórum, anuncios de ausencias).
        </li>
        <li>
          <strong>Los lados.</strong> Demócratas y republicanos aparecen siempre; si ningún miembro de uno de ellos
          hizo una declaración, la página lo indica, con la fecha del debate. El partido de un orador es la letra que
          le asignan los metadatos oficiales del Registro (GovInfo). Los independientes aparecen con su propia
          etiqueta, Independiente, y no con el partido con el que forman bancada (el Registro no publica la
          pertenencia a bancadas), y solo en un debate en el que un independiente hizo una declaración.
        </li>
        <li>
          Los lados aparecen siempre en el mismo orden: alfabético por la letra del partido (D, I, R).
        </li>
      </ul>
      <p>
        Una declaración solo cuenta como referida a la medida si el propio Registro la vincula con ella, de modo
        que puede omitirse un discurso que trata la medida sin nombrarla; en ese caso la página indica que ningún
        miembro de ese partido hizo una declaración. Las declaraciones se leen automáticamente del texto del
        Registro; para informar un error, use el enlace que aparece en cada página.
      </p>
      <p>
        <strong>Resúmenes hechos por IA.</strong> Cada declaración puede tener además un resumen de dos o tres
        oraciones, en inglés y en español, escrito con anticipación por el modelo Claude Haiku de Anthropic a partir
        de la declaración solamente, con las mismas instrucciones escritas para todas las declaraciones. El modelo
        no recibe el partido del orador. Cada oración se atribuye al orador con la palabra "dijo" ("El representante
        Lee dijo que el proyecto..."): un resumen informa lo que dijo el orador, no lo que el sitio considera cierto.
        Las palabras del orador que califican algo van entre comillas; las cifras se mantienen tal como las dijo el
        orador; no se agrega nada; el resumen nunca dice si una afirmación es cierta ni describe el motivo o el tono
        del orador; solo se informa lo que el orador dijo sobre esta medida, y se omiten los comentarios sobre otras
        personas, otros temas y los trámites. Además de la segunda solicitud descrita a continuación, un programa fijo
        revisa cada resumen en ambos idiomas: cada oración debe comenzar con "El representante [nombre] dijo que" (o "El
        senador [nombre] dijo que") o "[nombre] también dijo que", no se puede usar otro verbo de habla ("instó", "afirmó", "lo calificó de"), y
        una lista fija de términos que califican (como "extranjeros ilegales", "indocumentados", "extremo", "guerra
        de clases", "recortes de impuestos para los ricos", "sentido común") solo puede aparecer entre comillas,
        como palabras del orador. La lista es la misma para todos los oradores. Una segunda solicitud compara cada
        resumen con la declaración; un resumen señalado se reescribe una vez y se vuelve a verificar, y si vuelve a
        fallar no se muestra (la declaración completa sí). Cada resumen está marcado como hecho por IA y aparece
        junto a la declaración completa. Los resúmenes de un debate se muestran solo cuando la declaración de cada
        partido en él tiene uno aprobado; si no, la página muestra solo las declaraciones completas, para que ningún lado
        sea más fácil de leer que otro.
      </p>

      <h2 id="words-and-votes">Sus palabras y sus votos</h2>
      <p>
        La página de un miembro enumera cada proyecto sobre el que habló en el pleno de la Cámara o del Senado, del
        más reciente al más antiguo, con la fecha y un enlace a cada una de sus intervenciones en el Registro del
        Congreso, y junto a ello sus propios votos registrados para aprobar ese proyecto, con fechas. Solo ordena
        registros fechados: el sitio no juzga si las intervenciones y los votos de un miembro son coherentes ni
        describe ningún voto como un cambio de posición. Los lectores pueden seguir los enlaces y sacar sus propias
        conclusiones. Cobertura: desde el 119.º Congreso.
      </p>
      <ul>
        <li>
          <strong>Qué intervenciones.</strong> Los debates leídos son los mismos de los que provienen las
          declaraciones iniciales descritas arriba: el debate previo a cada votación registrada para aprobar un
          proyecto o una resolución conjunta o concurrente (aprobación, aprobación con suspensión de las reglas,
          adopción, aceptación de la versión de la otra cámara, anulación de un veto o un informe de conferencia).
          Se enumeran los turnos de palabra de todos los miembros en esos debates cuando el turno trata sobre la medida
          (con las mismas pruebas de arriba) y tiene al menos 100 palabras aparte de la forma de dirigirse a quien
          preside y de los trámites, el mismo mínimo que para las declaraciones iniciales. Se omiten los turnos más
          cortos y de trámite (ceder tiempo, solicitudes de consentimiento unánime, mociones). La regla es la misma
          para todos los miembros y partidos; el contenido o el tono de una intervención no influye en ella.
        </li>
        <li>
          <strong>Qué se muestra.</strong> Para cada intervención: la fecha, la cámara, la página del Registro con un
          enlace, su extensión y sus primeras palabras (unos 300 caracteres) tal como se publicaron, en inglés. No se
          escriben resúmenes de estas intervenciones. Un proyecto aparece solo cuando el miembro habló sobre él; un
          miembro que no habló sobre un proyecto no tiene una entrada para él, y no se dice nada al respecto.
        </li>
        <li>
          <strong>Qué votos.</strong> Junto a cada proyecto, los votos registrados del miembro en las votaciones
          para aprobarlo (los mismos tipos de votación de arriba), del más antiguo al más reciente, tal como los
          registraron el Secretario de la Cámara y el Senado. Cuando un miembro votó más de una vez (por ejemplo, en
          la aprobación de la Cámara y de nuevo en un informe de conferencia), cada voto es una fila aparte con su
          fecha.
        </li>
        <li>
          <strong>Límites.</strong> El Registro solo cuenta una intervención como referida a una medida si el propio
          Registro la vincula con ella, de modo que puede omitirse un discurso que trata un proyecto sin nombrarlo,
          sobre todo en el Senado, donde los discursos sobre un proyecto pueden repartirse en varios días y secciones.
          No se incluyen las intervenciones en otros debates, en comités ni fuera del Congreso. Los miembros pueden
          revisar sus palabras antes de que se imprima el Registro, y algunas intervenciones se presentaron por
          escrito en lugar de pronunciarse; el Registro se muestra tal como se publicó.
        </li>
      </ul>
      <p>
        En la página de un proyecto, la lista de <strong>Votaciones</strong> puede añadir el voto registrado de un
        miembro a cada votación nominal en el pleno, una línea por votación (primero se ofrecen los representantes del
        visitante según su última búsqueda de dirección; se puede elegir a cualquier miembro). Cuando un proyecto tiene
        más de 12 votaciones nominales, la lista se abre con las votaciones para aprobarlo y un toque muestra todas. No
        se incluyen las votaciones en comités ni las votaciones a viva voz: no hay un registro nominal miembro por
        miembro de ellas en los datos del Secretario de la Cámara y del Senado que usa este sitio.
      </p>

      <h2 id="terms">Palabras con definición</h2>
      <p>
        En los resúmenes hechos por IA, en el resumen del CRS de la página de un proyecto y del cuestionario, y en las
        preguntas de las votaciones nominales de un proyecto, algunos términos legislativos (como cloture,
        appropriations o joint resolution) tienen un subrayado punteado. Al tocar uno se abre su definición del{" "}
        <Link to="/glossary">glosario</Link>, la primera vez que aparece en cada resumen o pregunta. Las palabras quedan
        como se publicaron; solo se agrega la definición. Las definiciones describen solo el procedimiento y siguen los
        glosarios de Congress.gov y del Senado en palabras sencillas.
      </p>

      <h2 id="offices">Qué hace cada cargo</h2>
      <p>
        La tarjeta de cada funcionario, y el encabezado de la página de cada miembro y funcionario estatal, tiene una
        línea sencilla que dice qué hace el cargo, con una (i) que indica cuántos hay, el período, cómo se eligen y qué
        deciden. El mismo texto llena la página <Link to="/who-does-what">Quién hace qué</Link>. El texto de cada cargo
        se redacta una sola vez y enumera las fuentes con que se verificó: la Constitución de EE. UU. (verificada con
        la transcripción de los Archivos Nacionales), el Código de EE. UU. y el reglamento de la Cámara en govinfo.gov;
        para California, la edición de la constitución estatal del Secretario de la Asamblea y su manual "California's
        Legislature", los documentos de requisitos de 2026 de la Secretaría de Estado y las páginas de la Fiscalía
        General y de la Junta de Igualación; para el Condado de Orange y Los Alamitos, el sitio web de cada oficina.
        El sitio de códigos de la Legislatura (leginfo) rechaza las consultas automáticas, así que no se enlaza como
        fuente. Si un dato no figura en una fuente verificada, se omite. Para los estados distintos de California, el
        texto usa una redacción válida en todos los estados y enlaza a la legislatura de ese estado; las cifras y los
        períodos no se dan hasta verificarlos.
      </p>

      <h2 id="constitution">La página de la Constitución</h2>
      <p>
        La <Link to="/constitution">página de la Constitución</Link> muestra el texto completo, dividido en el
        Preámbulo, cada sección de los Artículos I a VII y cada una de las 27 enmiendas. Las palabras son las
        transcripciones de los Archivos Nacionales de la Constitución, la Carta de Derechos y las Enmiendas XI a XXVII,
        en inglés y con su ortografía, mayúsculas y puntuación originales (como "defence" y "chuse"); las cláusulas se
        numeran cuando una sección tiene más de un párrafo. Las fechas de ratificación son las que dan los Archivos
        Nacionales. Cuando una enmienda posterior cambió palabras de una parte anterior, la página marca esas palabras
        y nombra la enmienda tal como lo hacen los Archivos Nacionales, sin decir nada sobre lo que significa el cambio.
      </p>
      <p>
        Cada parte tiene un resumen hecho por IA de lo que dicen sus palabras y una versión más sencilla ("Explícalo
        fácil"), en inglés y en español, escritos una sola vez por Claude Haiku con las mismas instrucciones escritas para
        todas las partes: quién debe, puede o no puede hacer qué, como lo dice el texto ("shall" sigue siendo
        "debe"); los números y grupos del propio texto; todos los elementos de una lista o ninguno; y nada de
        propósito, importancia, historia, interpretaciones de los tribunales, ejemplos actuales, analogías ni palabras
        que juzguen. Para una enmienda que cambió texto anterior, el resumen puede decir qué cambió, usando solo las
        palabras de ambas partes. Una segunda solicitud verifica cada uno contra el texto literal y enumera todo lo que el
        texto no respalda; un resumen señalado se reescribe una vez y se verifica de nuevo, y si vuelve a fallar no se
        muestra. Solo se muestran los resúmenes que pasan, y solo mientras el texto del que se escribieron no cambie.
        Una parte sin resumen muestra su texto original abierto. Cómo han interpretado los tribunales cada parte se
        deja a la Constitución Anotada (Biblioteca del Congreso), enlazada desde cada parte.
      </p>

      <h2 id="court">Fallos de la Corte Suprema</h2>
      <p>
        <Link to="/court">Fallos de la Corte Suprema</Link> lista cada opinión de las propias listas de opiniones de la
        Corte (supremecourt.gov, "Opinions of the Court") desde el período de octubre de 2023: decisiones en casos con
        argumentos orales y las opiniones per curiam (sin firma) de la Corte, incluidas las de solicitudes de emergencia.
        No se incluyen las listas de órdenes ni las órdenes sin opinión. Un proceso lee cada lista y cada PDF de
        supremecourt.gov todos los días mientras la Corte publica opiniones (de octubre a principios de julio) y una vez
        por semana el resto del año, una solicitud por segundo como pide el sitio. Cuando la Corte reemplaza una opinión
        provisional (slip opinion) por su edición preliminar o el volumen encuadernado, la página se vuelve a leer del
        archivo nuevo. Los PDF de las ediciones preliminares guardan las letras "fi" y "fl" como un solo carácter que los
        lectores de texto comunes convierten en una "f" sola; leemos esos caracteres por sus nombres en las fuentes del
        PDF, así que el texto queda exactamente como se imprimió.
      </p>
      <p>
        <strong>El syllabus.</strong> Cada opinión comienza con un syllabus: un resumen del caso y de la decisión escrito
        por el Relator de Decisiones de la Corte. No forma parte de la opinión de la Corte ni tiene fuerza legal; es de
        dominio público. La página del caso lo muestra, tal como se imprimió (en inglés), en un panel cerrado.
      </p>
      <p>
        <strong>Quién escribió y quién se unió.</strong> Al final del syllabus la Corte imprime una línea que nombra
        quién emitió la opinión de la Corte, quién se unió a ella (en todo o en parte) y quién presentó cada opinión
        concurrente y disidente y quién se unió a ellas. Guardamos esa línea tal cual y leemos de ella la posición de
        cada magistrado con reglas fijas, las mismas para todos: <em>se unió a la opinión de la Corte</em> (la escribió o
        se unió a ella, en todo o en parte); <em>se unió y concurrió</em> (además escribió o se unió a una opinión
        concurrente); <em>concurrió solo en el fallo</em> (estuvo de acuerdo con el resultado sin unirse a la opinión de
        la Corte); <em>disintió en parte</em> (escribió o se unió a una opinión disidente en parte); <em>disintió</em>;
        <em> no participó</em>. Una opinión per curiam no tiene esa línea, así que las posiciones salen de los
        encabezados que la Corte imprime en cada opinión separada y de los votos anotados ("Justice X would deny the
        application"); cada magistrado que participó y que no aparece escribiendo o uniéndose a una disidencia o a una
        concurrencia solo en el fallo se cuenta como unido a la per curiam. Si alguna parte de la línea no se puede leer
        con estas reglas (un nombre que no es de un magistrado que participó, un magistrado omitido, una forma de
        redacción que las reglas no conocen), o las opiniones que nombra no coinciden con los encabezados del texto, el
        caso muestra la línea tal como se imprimió y ninguna posición, y queda fuera de todos los conteos, en vez de
        adivinar. La votación que se muestra ("6–3") cuenta a los magistrados del lado del fallo de la Corte y a los que
        disintieron en todo o en parte; las disidencias parciales se indican al lado. En casos decididos juntos, un
        magistrado puede participar en uno y no en otro; la nota de la posición lo dice, como lo dice la línea.
      </p>
      <p>
        <strong>Resumen del caso en lenguaje sencillo.</strong> Lo escribe una vez Claude Haiku a partir del syllabus (o,
        para una opinión per curiam sin syllabus, de la opinión), en inglés y español, en cuatro partes: la pregunta, lo
        que decidió la Corte, el razonamiento de la Corte según su opinión, y qué sigue para el caso (por ejemplo,
        "reversed and remanded" explicado en palabras sencillas). Nunca describe efectos sobre personas o políticas, no
        nombra a ningún magistrado, no da la votación y no usa palabras que califiquen ni etiquetas ideológicas. Una
        segunda solicitud lo verifica contra el syllabus y un programa revisa su redacción; un resumen señalado se
        reescribe una vez y se verifica de nuevo, y si vuelve a fallar no se muestra. Se muestra solo mientras el
        syllabus del que se escribió no cambie.
      </p>
      <p>
        <strong>Resumen de cada opinión.</strong> Cada opinión de un caso, la de la Corte y cada concurrente y disidente,
        tiene su propio resumen breve del texto de esa opinión: de 2 a 4 oraciones, de 50 a 110 palabras para todas las
        opiniones, atribuido a su autor ("El magistrado X escribió que…", "X también escribió que…"; "escribió" es el
        único verbo), con las palabras calificativas de la propia opinión entre comillas, y nada sobre otros magistrados
        o sus opiniones. Se usan las mismas instrucciones para cada opinión y cada magistrado; un programa rechaza otros
        verbos de atribución, palabras que califican, etiquetas ideológicas y de partido, y el nombre de cualquier otro
        magistrado. El mismo proceso de verificación y reescritura de arriba. La página de un caso muestra estos resúmenes solo cuando cada opinión del caso tiene uno que pasó, para que nunca se resuma la opinión de un lado y no la del otro.
      </p>
      <p>
        <strong>El historial de cada magistrado.</strong> Para cada magistrado, conteos de las opiniones que escribió (por
        tipo) y de cada posición que tomó, cada conteo con enlace a sus casos. Las opiniones per curiam no llevan firma y
        no se cuentan como escritas por nadie. No hay puntajes, clasificaciones ni etiquetas. Junto al nombre de cada
        magistrado, la página da el Presidente que lo nominó, como en /government.
      </p>
      <p>
        <strong>Enlaces a la Constitución.</strong> Un caso enlaza a una parte de <Link to="/constitution">la página de
        la Constitución</Link> cuando su syllabus nombra esa parte: una enmienda por su nombre ("Fourteenth Amendment") o
        un artículo con su sección ("Art. I, § 8"). Es una referencia cruzada por nombre, no una lectura de lo que el
        caso decidió sobre esa parte. La Corte no publica etiquetas de tema para sus casos, así que no hay filtro por tema.
      </p>

      <h2 id="bill-list">La lista de proyectos: etapas y orden</h2>
      <p>
        La página de proyectos muestra los proyectos y resoluciones cuya última acción cae en las fechas elegidas (los
        últimos 30 días, salvo que elija otro rango o todo el Congreso). Cada uno se coloca en un solo grupo según la
        etapa más avanzada con fecha en su registro, con las mismas fechas que las etapas de la página de cada proyecto
        (vea "En qué etapa está un proyecto" más abajo): se convirtió en ley; vetado; enviado al Presidente; aprobado por
        ambas cámaras (todavía no enviado al Presidente); aprobado por el Senado pero no por la Cámara; aprobado por la
        Cámara pero no por el Senado; rechazado en votación (una cámara lo votó y no lo aprobó ninguna); informado por
        un comité; solo presentado. Los grupos se muestran en ese orden,
        primero los más avanzados, y dentro de cada grupo primero la última acción más reciente y luego el número más
        bajo. Una resolución simple solo necesita su propia cámara, así que una adoptada aparece bajo la cámara que la
        adoptó. Una votación rechazada pasa un proyecto a "Rechazado en votación" solo si no lo ha aprobado ninguna
        cámara; uno aprobado por una cámara se queda bajo esa cámara, y su página muestra la votación rechazada. "Solo
        presentado" empieza cerrado porque contiene la mayoría de los proyectos. Una búsqueda en la página abarca todos
        los Congresos desde 2023 y deja de lado las fechas, la etapa y el tema elegidos.
      </p>

      <h2 id="bill-titles">Títulos de los proyectos, otros nombres y siglas</h2>
      <p>
        GovInfo Bill Status enumera todos los títulos que ha tenido un proyecto, cada uno con su tipo tal como se publica:
        el título oficial al presentarse y según lo enmendó cada cámara; los títulos cortos al presentarse, al ser
        informado, al aprobarlo cada cámara y al promulgarse; los títulos cortos "de partes de este proyecto" (los
        nombres de partes de un proyecto más grande); los títulos populares que asigna la Biblioteca del Congreso; y el
        título que muestra Congress.gov. Los guardamos todos, tal como se publican, y la búsqueda los lee todos, así que
        un proyecto se puede encontrar por cualquiera de sus nombres. La página de un proyecto muestra sus otros títulos
        cortos y populares bajo el encabezado, como "También conocido como".
      </p>
      <p>
        El encabezado de un proyecto, y su nombre en todas las listas, es el nombre que Congress.gov usa actualmente: su
        título para mostrar cuando es un nombre y no solo uno de los títulos oficiales del proyecto; si no, el título corto
        registrado al presentarse el proyecto; si no, el título oficial. El título corto de presentación y el título
        oficial se guardan tal como se publicaron, y un título corto de presentación distinto aparece en "También conocido
        como". Después del nombre en el encabezado de la página de un proyecto, las iniciales entre paréntesis (por
        ejemplo "BAAJA") se derivan con nuestra regla fija descrita abajo; no son un nombre oficial. Solo se muestran
        cuando el título del encabezado da una sigla de tres a ocho letras, y no cuando el nombre ya es corto o es una
        sigla (empieza con una palabra en mayúsculas o tiene tres palabras o menos además de un año al final).
      </p>
      <p>
        La búsqueda también reconoce siglas, derivadas de los títulos con una regla fija: de cada título corto (no los de
        partes de un proyecto), de cada título popular y del título que muestra Congress.gov cuando es un nombre y no el
        título oficial, se toma la primera letra de cada palabra, omitiendo "a", "an", "and", "for", "in", "of", "on", "the"
        y "to", y quitando un año al final ("of 2026"). Cada título da dos siglas: con "Act" y sin él. Solo se guardan
        las siglas de tres letras o más. Así, la Bipartisan American Affordability and Jobs Act of 2026 se encuentra como
        "BAAJA", y la One Big Beautiful Bill Act como "OBBBA". Cuando el texto escrito es exactamente una de las siglas de
        un proyecto, ese proyecto aparece primero. No se agregan a mano apodos que usan los medios o las campañas; solo se
        usan los títulos del registro oficial.
      </p>

      <h2 id="bill-extras">Estimaciones de costo, informes de comités y proyectos relacionados</h2>
      <p>
        Tres líneas de la página de un proyecto provienen del archivo GovInfo Bill Status del proyecto, el mismo archivo del
        que se lee el resto del registro, y son iguales para todos los proyectos. <strong>Estimación de costo de la
        CBO:</strong> cada publicación de la Oficina de Presupuesto del Congreso (CBO) que el archivo lista para el
        proyecto, con el título de la propia CBO, la fecha en que la CBO la publicó (el archivo da una hora en UTC; mostramos
        la fecha en Washington) y un enlace a cbo.gov. Un proyecto puede tener varias (por ejemplo una para la versión que
        informó un comité y otra para la versión que aprobó una cámara); se listan todas, y debajo se muestra la descripción
        de la propia CBO sobre qué versión cubre. No mostramos ninguna cifra en dólares: léala en el enlace. "No hay una
        estimación de costo de la CBO registrada" significa que el archivo del proyecto no lista ninguna. No significa que el
        proyecto no cueste nada: la CBO estima sobre todo proyectos que un comité ha informado, así que la mayoría de los
        proyectos no tienen una, cualquiera que sea su costo.
      </p>
      <p>
        <strong>Informe de comité:</strong> la cita del informe exactamente como la imprime el archivo (por ejemplo "H.
        Rept. 119-106,Book 1"; algunos proyectos tienen varios). El archivo no da fecha ni enlace, así que el enlace se
        construye con la cámara, el Congreso y el número del informe de la cita, y lleva a ese informe en Congress.gov. La
        fecha es la fecha de publicación del informe según los registros de informes de comités de Congress.gov, y se muestra
        cuando ya se ha consultado. Un proyecto sin informe de comité listado muestra "No hay un informe de comité
        registrado", que solo dice que el archivo no lista ninguno.
      </p>
      <p>
        <strong>Proyectos relacionados:</strong> cada proyecto que el archivo lista como relacionado, en el orden del
        archivo, con la etiqueta de la relación exactamente como se imprime ("Identical bill", "Related bill",
        "Procedurally related", "Public law contains the text", etc.; el archivo imprime algunas etiquetas con más de una
        ortografía y conservamos cada una como se imprime). Las etiquetas las asignan el Servicio de Investigación del
        Congreso, la Cámara o la Imprenta del Gobierno, no nosotros. Los proyectos no se agrupan ni se ordenan por
        importancia, y una etiqueta solo dice cómo el registro relaciona los dos proyectos; no dice que tengan la misma
        posición, que uno sustituyera al otro ni cómo votó algún miembro. Un proyecto relacionado aparece en la página del
        proyecto cuyo archivo lo nombra; la página del otro proyecto lo lista solo si su propio archivo lo hace. Los
        proyectos relacionados de otro Congreso enlazan a Congress.gov.
      </p>
      <p>
        Hasta que termine la primera lectura completa de los archivos de proyectos, la página de un proyecto dice que estas
        líneas todavía no están cargadas en lugar de "ninguna registrada". El registro se lee de nuevo cada vez que cambia el
        archivo de un proyecto.
      </p>

      <h2 id="reconsider">Mociones para reconsiderar</h2>
      <p>
        Cuando las acciones del Senado sobre un proyecto registran que un senador presentó una moción para
        reconsiderar una votación nominal, la página de esa votación dice quién y cuándo, con la acción tal como se
        publicó y un enlace a la Regla XIII del Senado, que permite presentar la moción solo a un senador que votó
        con el lado ganador o que no votó. El nombre se vincula a un miembro solo cuando un único senador en
        funciones en esa fecha tiene ese apellido (y estado, si se indica). La página no dice nada sobre por qué se
        presentó la moción.
      </p>

      <h2 id="amendments">Detalles de enmiendas en votaciones nominales</h2>
      <p>
        En una votación nominal sobre una enmienda, la línea de detalle de la votación muestra lo que el secretario de la
        cámara imprimió sobre la enmienda, bajo una sola etiqueta, "Detalles de la enmienda tal como los imprime el
        secretario". Los dos secretarios imprimen cosas distintas. El Secretario de la Cámara imprime el autor de la enmienda
        junto con su designación como un solo texto (por ejemplo "Grothman of Wisconsin Part A Amendment No. 316") y ninguna
        declaración de propósito. El Secretario del Senado imprime una declaración de propósito (por ejemplo "In the nature
        of a substitute." o "No Statement of Purpose on File" cuando no hay) y la enmienda o enmiendas a las que se
        presenta, y ningún autor. Mostramos el texto de cada cámara tal como se imprime, en el mismo lugar y bajo la misma
        etiqueta, y no agregamos nada: ningún autor para una enmienda del Senado, ningún propósito para una de la Cámara, ni
        interpretación de lo que hace una enmienda o de cómo votó un miembro.
      </p>
      <p>
        Como solo el secretario de una cámara imprime el autor, el sitio no tiene una lista de enmiendas presentadas por
        cada miembro. Cubriría por completo a la Cámara y nada al Senado, y los miembros se tratan igual o no se muestran.
        Las votaciones nominales sobre enmiendas son solo una parte de las enmiendas: muchas se aprueban a viva voz o nunca
        se votan.
      </p>

      <h2 id="committee-action">Qué hizo un comité con un proyecto</h2>
      <p>
        GovInfo Bill Status lista, para cada comité al que se remitió un proyecto, los pasos que ese comité dio, con las
        palabras del registro ("Referred To", "Hearings By", "Markup By", "Reported By", "Discharged From"). Las páginas de
        comités y de proyectos muestran esas palabras y, antes, una línea sencilla elegida con un orden fijo, igual para
        todo comité, cámara y patrocinador: el paso más avanzado de la lista. Primero, informado (incluido un proyecto que
        el comité redactó e informó él mismo); luego, sacado del comité sin su informe; luego, audiencia o sesión de
        enmiendas; luego, cartas intercambiadas con otro comité; y, por último, remitido sin otro paso en el registro.
        Cuando la lista no tiene nada legible (solo "Unknown"), no se muestra línea sencilla. Los pasos de un subcomité
        aparecen en la página del subcomité y no se suman a los del comité en pleno.
      </p>
      <p>
        En la página de un comité, la lista de proyectos remitidos a él que aprobó la Cámara o el Senado empieza con un
        conteo: cuántos de esos proyectos informó el comité, del total en ese Congreso. Un proyecto puede aprobarse sin el
        informe de cada comité al que se remitió: otro comité puede informarlo, o la cámara puede considerarlo
        directamente, por ejemplo con la suspensión de las reglas en la Cámara o por consentimiento unánime en el Senado.
        El conteo describe el registro; no mide el trabajo de un comité ni de su presidencia, y los comités no se ordenan
        por él.
      </p>

      <h2 id="bill-status">Estado de los proyectos: ley, adoptado, avanzando, detenido, presentado</h2>
      <p>
        Cada proyecto y resolución lleva una etiqueta de estado, por reglas fijas a partir de las fechas del registro. Se
        convirtió en ley: fue promulgado. Adoptado: una medida que terminó su trámite sin convertirse en ley. Una
        resolución simple (H.Res., S.Res.) se adopta cuando su propia cámara la aprueba; una resolución concurrente, cuando
        lo hacen ambas cámaras; una propuesta de enmienda constitucional, cuando ambas cámaras la aprueban, porque pasa a
        los estados y no al Presidente. Avanzando: un comité lo informó, una cámara lo aprobó o se envió al Presidente. Una
        votación de cloture o para considerarlo que fracasa no cambia el estado, porque puede repetirse; la página del
        proyecto la muestra como la última votación y la cronología de la portada la incluye el día en que ocurre.
        Detenido: una cámara lo rechazó y no lo ha aprobado después; el Presidente lo vetó y no se ha anulado el veto; o su
        Congreso terminó antes de que fuera ley. Un veto anulado por ambas cámaras se muestra como ley. Presentado: no ha
        pasado nada desde que se presentó y se remitió a un comité; ahí está la mayoría de los proyectos, así que esas
        fichas no llevan color. En la línea de tiempo de la página de inicio, la etiqueta muestra lo que hizo cada paso:
        una votación aprobada hace avanzar un proyecto o adopta una resolución simple, una votación rechazada o un veto lo
        detiene. Los colores indican solo el estado, nunca el partido.
      </p>
      <h2 id="what-next">Qué pasa ahora (Presidente y veto)</h2>
      <p>
        Cuando un proyecto se envió al Presidente o fue vetado, su página muestra los caminos posibles desde ahí. Vienen
        del Artículo I, Sección 7 de la Constitución, no de predicciones. El Presidente tiene diez días, sin contar los
        domingos, para firmarlo o vetarlo. El conteo empieza el día siguiente a su presentación. Un proyecto que el Presidente no firma ni devuelve se convierte en ley sin firma, salvo que el Congreso
        haya levantado sus sesiones y no pueda recibirlo (un veto de bolsillo). Un proyecto vetado vuelve a la cámara donde
        empezó, que vota primero. Deben estar de acuerdo dos tercios de los miembros presentes que votan, y luego dos
        tercios de la otra cámara. Los dos tercios se calculan con los votos sí y no de la votación nominal; los votos
        "presente" no cuentan. Un proyecto que no se ha promulgado cuando termina un Congreso (el 3 de enero de un año
        impar) muere.
      </p>
      <p>
        Los hitos (enviado al Presidente, vetado, convertido en ley) se leen de la API de Congress.gov. La revisión está
        programada cada hora, pero suele empezar con horas de retraso, así que la página de inicio y la de la semana
        muestran cuándo se hizo por última vez. Hasta que la Biblioteca del Congreso agrega su propia entrada "Vetoed by
        President", la fecha del veto es la de las entradas del pleno de la Cámara o el Senado sobre el mensaje de veto.
      </p>
      <h2 id="bill-stage">En qué etapa está un proyecto</h2>
      <p>
        Las etapas en la parte superior de la página de un proyecto se construyen a partir de la lista oficial de acciones
        del proyecto en GovInfo Bill Status. Cada etapa es la primera fecha en que aparece su código de acción de la
        Biblioteca del Congreso: presentado; informado por un comité (5000 o 14000); aprobado o adoptado por la Cámara
        (8000) o rechazado allí (9000); lo mismo en el Senado (17000, 18000); presentado al Presidente (28000); vetado
        (31000); convertido en ley (36000, solo cuando la acción dice que se convirtió en ley pública o privada, no solo que
        fue firmado). La etapa del comité también muestra la fecha en que el proyecto fue remitido, según su lista de comités.
      </p>
      <p>
        Las etapas dependen del tipo de medida. Una resolución simple (H.Res., S.Res.) solo necesita su propia cámara. Una
        resolución concurrente necesita ambas cámaras y no se envía al Presidente. Una resolución conjunta cuyo título
        oficial propone una enmienda a la Constitución pasa a los estados después de que ambas cámaras la aprueban; la
        ratificación estatal no está en los registros que usamos, así que esa etapa no tiene fecha. Los proyectos de ley y
        las demás resoluciones conjuntas se envían al Presidente.
      </p>
      <p>
        No se completa nada por suposición. Cuando una etapa posterior está en el registro pero falta la fecha de una
        anterior, la anterior dice "Fecha no registrada". Cuando un proyecto avanzó sin un informe de comité en el registro
        (un comité puede ser relevado u omitido), la etapa del comité lo indica. Una votación nominal se enlaza a una etapa
        solo cuando hay exactamente una votación de aprobación en esa cámara ese día; muchos proyectos se aprueban a viva
        voz, sin votación nominal. La frase "Siguiente paso" nombra la cámara que actuaría después, y dice que hay una
        votación programada solo cuando la agenda del pleno de la Cámara o una sesión de enmiendas de un comité incluye el
        proyecto. Para un proyecto de un Congreso anterior que no se convirtió en ley, la página dice que el Congreso terminó
        sin que se convirtiera en ley: los proyectos que no se aprueban antes del fin de un Congreso tendrían que presentarse
        de nuevo. La sección "Pasos y acciones" muestra cada fecha registrada con su código de acción y enlaza a la lista
        completa de acciones en Congress.gov.
      </p>

      <h2 id="learn">Aprender: las explicaciones y sus ejemplos en vivo</h2>
      <p>
        Las páginas de <Link to="/learn">Aprender</Link> explican una idea cada una en lenguaje sencillo, con enlaces a la Constitución,
        las reglas de la Cámara y del Senado y otras fuentes oficiales, y luego la muestran con registros reales de este sitio en
        "Véalo en vivo". Nadie elige esos registros. Cada uno es el registro más reciente de su tipo según una regla fija que se
        muestra a su lado, y que solo mira fechas, procedimiento y cantidades, nunca el partido, el patrocinador ni el tema:
      </p>
      <ul className="plain">
        <li><strong>Ley más reciente:</strong> la fecha más reciente en que un proyecto se convirtió en ley; entre las leyes firmadas el mismo día, el número de ley pública más alto.</li>
        <li><strong>Aprobado en una cámara y luego detenido:</strong> un proyecto o resolución conjunta que se aprobó en una cámara hace al menos 90 días, no se ha aprobado ni rechazado en la otra, no se envió al Presidente y cuya última acción es de no más de 14 días después de aprobarse (la otra cámara lo recibe y lo remite a un comité). Se muestra la aprobación más reciente de este tipo.</li>
        <li><strong>Votaciones:</strong> la votación nominal más reciente de cada tipo, con las mismas categorías que las tablas de votaciones: aprobación de un proyecto por mayoría simple, suspensión de las reglas en la Cámara (dos tercios), cloture en el Senado con tres quintos, confirmación en el Senado y anulación de un veto.</li>
        <li><strong>Aprobado sin votación nominal:</strong> el proyecto más reciente que se aprobó en la Cámara sin votación nominal de la Cámara sobre su aprobación en nuestros registros.</li>
        <li><strong>Cabildeo:</strong> el proyecto del Congreso actual sobre el que más organizaciones informaron cabildeo (el del Congreso anterior en las primeras semanas de un Congreso nuevo).</li>
        <li><strong>Reunión de comité:</strong> la reunión de comité más reciente que ya se celebró. <strong>Líderes:</strong> los cinco cargos principales de cada cámara que se ocupan hoy.</li>
      </ul>
      <p>
        Los ejemplos se calculan a partir de la base de datos dos veces al día, después de las actualizaciones de proyectos,
        votaciones, cabildeo, reuniones de comité y miembros, y se publican en un solo archivo pequeño, así que todos los
        visitantes ven los mismos. Las páginas de datos enlazan a la explicación correspondiente con una línea "Cómo funciona".
      </p>

      <h2 id="weekly-bill">El proyecto de la semana</h2>
      <p>
        Cada semana se cuenta la historia completa de un proyecto: qué hace, en qué etapa está, la votación registrada y
        quién informó cabildeo sobre él. Nadie lo elige. Una regla fija lo selecciona del registro oficial. Las selecciones se
        calculan con los registros de proyectos y votaciones cada vez que esos registros se actualizan (dos veces al
        día, después de las actualizaciones de proyectos y votaciones), y todos los visitantes ven las mismas selecciones.
      </p>
      <p>
        Las semanas van de sábado a viernes, con las fechas que registra el Congreso (la fecha de una votación nominal es su
        fecha en Washington). El Congreso rara vez vota los fines de semana, así que la selección de una semana está lista el
        sábado por la mañana y tiene como máximo unos ocho días. Solo una semana que ya terminó tiene selección, así que no
        cambia mientras la semana está en curso. Solo pueden elegirse proyectos de
        ley y resoluciones conjuntas (H.R., S., H.J.Res., S.J.Res.), porque son las medidas que pueden convertirse en ley; se
        omiten las resoluciones simples y concurrentes, en parte porque la Cámara adopta sus "reglas" de debate por votación
        nominal casi cada semana. Además, el proyecto debe tener al menos una votación nominal registrada sobre su aprobación
        antes del fin de la semana, para que haya un voto registrado que mostrar. Muchos proyectos, incluidos muchos que se
        convierten en ley, se aprueban a viva voz o por consentimiento unánime y nunca se eligen.
      </p>
      <p>
        Los proyectos se ordenan por lo que les pasó esa semana: primero, uno que se convirtió en ley o fue vetado; luego uno
        aprobado por su segunda cámara; luego uno aprobado por su primera cámara en votación nominal esa semana; luego uno
        rechazado en una votación de aprobación esa semana. En caso de empate gana el proyecto con más votaciones nominales
        esa semana (de cualquier tipo, como cloture o enmiendas), luego el tipo (H.R., S., H.J.Res., S.J.Res.) y luego el
        número menor. Si ningún proyecto cumple la regla en una semana (por ejemplo, durante un receso), la página lo dice y
        muestra la selección más reciente. Un proyecto que ya fue elegido en una semana anterior se omite, y se elige el
        siguiente en el orden; si no hay otro, esa semana no tiene selección. Por eso la selección de cada semana se calcula
        en orden desde la primera semana de cobertura (la semana del 3 de enero de 2023).
      </p>
      <p>
        La votación que se muestra es la votación nominal de aprobación más reciente del proyecto hasta el fin de esa semana.
        Usted puede decir cómo habría votado antes de ver el resultado; su respuesta se queda en la página, no se envía ni se
        guarda, y no se calcula ningún puntaje. El resumen de cabildeo cuenta los informes trimestrales que mencionan el
        proyecto y los clientes para quienes se presentaron; no muestra montos, porque los ingresos de un informe cubren
        todos sus temas. El resumen en lenguaje sencillo es el mismo resumen hecho por IA de la página del proyecto, con la
        misma etiqueta. Las fechas de los proyectos pueden llegar de GovInfo con unos días de retraso, así que la selección de
        una semana pasada puede cambiar una vez, cuando llega un registro tardío.
      </p>

      <h2 id="photos">Fotos</h2>
      <p>
        Los miembros del Congreso aparecen con su retrato oficial, de la colección de dominio público que mantiene el
        proyecto unitedstates/images (las fotos oficiales del Congreso). El mosaico de rostros de la página de inicio se
        arma con esa colección de la misma manera para todos los miembros en funciones, en orden alfabético por apellido y
        sin colores de partido; si la colección no tiene foto de un miembro, se muestran sus iniciales, y el proceso registra quiénes son. Los funcionarios estatales aparecen con la foto que enlaza Open States solo cuando está en el
        sitio de la legislatura o del estado (una dirección .gov o .us, o el sitio oficial de la legislatura); se omiten
        las fotos de sitios de campaña, de bancadas, de noticias o de búsqueda de imágenes, para que las fotos de ningún
        partido vengan de sus propios sitios. Si en la Cámara o el Senado de un estado la proporción de demócratas con foto
        y la de republicanos con foto difieren en más de 20 puntos (con al menos cinco de cada uno), nadie de esa cámara
        aparece con foto, para que ningún partido se vea más completo. Esto se revisa cada vez que se actualizan los datos. Cuando una fuente no tiene foto, no se muestra ninguna. Los
        funcionarios de condados y ciudades aparecen sin foto en todas partes, porque ninguna fuente las reúne para
        todos los lugares.
      </p>

      <h2 id="on-the-ballot">En la boleta</h2>
      <p>
        La página En la boleta muestra los escaños de cada boleta de elección general y quién los ocupa ahora. Se calcula a
        partir de las fechas de fin de los períodos, no de quién se presenta: un escaño está en la boleta de un año cuando el
        período de su titular termina después del 3 de enero del año anterior y a más tardar el 3 de enero posterior a la
        elección de ese año. Así también se incluye a un senador designado hasta una elección especial. Los escaños de la
        Cámara de la próxima elección aparecen cuando asumen los miembros elegidos antes. Los ciclos de California (cargos
        estatales en los años de elección de gobernador, y los distritos pares e impares del Senado estatal en elecciones
        alternas) siguen la constitución del estado; los del Condado de Orange provienen de las fechas de los períodos de
        cada funcionario. Después de una elección, cuando comienzan los nuevos períodos y aparecen en la lista oficial de
        miembros, cada escaño indica si quien lo ocupaba regresó y, en el Senado, quién lo ocupa ahora. En la Cámara solo
        se indica si el miembro regresó, porque los distritos pueden cambiar entre un Congreso y otro. El sitio no dice
        que alguien perdió: puede que no se haya presentado. Los retratos que faltan se muestran como una silueta gris.
        Los candidatos inscritos están en la página de candidatos de 2028.
        Quién se ha inscrito: la página de cada escaño lista a todos los que la FEC muestra como candidatos activos para la
        próxima elección de ese escaño. El proceso semanal carga la Cámara para la próxima elección (2028) y el Senado
        para las próximas tres (2028, 2030, 2032), de modo que todos los escaños quedan cubiertos. De cada inscrito se
        guarda el nombre y el partido tal como constan, el estado de titular, aspirante o escaño abierto según la FEC,
        "ha recaudado fondos" según la FEC, la fecha en que la FEC recibió por primera vez un documento de ese candidato
        ("Con la FEC desde") y, cuando hay informes, los ingresos de los dos años que terminan en el año de la elección.
        Esa fecha corresponde al número de identificación del candidato en la FEC, por lo que puede ser anterior a la
        contienda actual si la persona se inscribió para una elección anterior. Los nombres se muestran en orden de
        lectura ("Adam Schiff"); la forma de la FEC ("SCHIFF, ADAM") está en el título del enlace. La lista se ordena
        igual para todos los escaños: primero el titular, luego la inscripción más antigua y después el nombre. Un
        candidato debe inscribirse ante la FEC dentro de los 15 días de recaudar o gastar más de $5,000
        (<a href="https://www.fec.gov/help-candidates-and-committees/filing-reports/registering-candidate/">FEC</a>).
        Inscribirse ante la FEC no es calificar para la boleta: cada estado fija su propio plazo, con enlace en la página
        de cada escaño. Los nuevos inscritos aparecen tras la actualización semanal, y la página muestra la fecha de la última.
      </p>

      <h2 id="first-time-voter">¿Va a votar por primera vez?</h2>
      <p>
        La página ¿Va a votar por primera vez? da tres pasos: inscribirse, conocer su boleta y saber quién le representa.
        Solo afirma lo que no cambia de un estado a otro: la Enmienda 26 fija la edad para votar en 18 años para los
        ciudadanos de EE. UU. Las fechas límite, las reglas de identificación y las edades de preinscripción varían según el
        estado y cambian, así que la página no las enumera; enlaza a vote.gov, el sitio de inscripción del gobierno de
        EE. UU., que lleva a la oficina electoral de cada estado. Para quienes visitan desde California (según una búsqueda
        guardada en este dispositivo) también enlaza a las páginas de la Secretaría de Estado para inscribirse en línea,
        consultar el estado de la inscripción y preinscribirse. Se comprobó que esos enlaces respondían en noviembre de
        2026. Los enlaces propios de otros estados se agregarán solo desde fuentes oficiales.
      </p>

      <h2 id="my-ballot">Su boleta de 2028</h2>
      <p>
        Su boleta de 2028 muestra cada contienda y medida estatal en la que votará en 2028, por elección (en California, la
        primaria del 7 de marzo y la general del 7 de noviembre), en el orden de las boletas de California: Presidente,
        Senado de EE. UU., Cámara de EE. UU., Senado estatal, Asamblea, luego los cargos del condado y la ciudad, y luego las
        medidas. Se arma con los números de distrito de la última búsqueda en este dispositivo; la dirección nunca se guarda
        ni se envía a ningún lugar nuevo, y la dirección de la página no lleva nada personal. Qué escaños están en la boleta
        sale de las mismas reglas que En la boleta: la fecha de fin del período de cada funcionario, el calendario de
        períodos de la Constitución de California (los 80 escaños de la Asamblea; los distritos impares del Senado estatal
        en los años presidenciales) y las fechas de los períodos del Condado de Orange y de las ciudades. Cada contienda
        muestra quién ocupa el escaño ahora, nunca una lista de candidatos: los candidatos se conocen solo cuando cierra la
        inscripción y la oficina electoral los certifica. Un escaño cuyo titular para esta boleta aún no asume (los miembros
        de la Cámara elegidos en 2026 asumen el 3 de enero de 2027; los de la Asamblea, el 7 de diciembre de 2026) indica
        cuándo se mostrará. California y otros ocho estados cambian sus distritos del Congreso para el 120.º Congreso, así
        que una búsqueda hecha con los límites anteriores pide buscar de nuevo en lugar de adivinar el nuevo distrito. Las
        fechas límite y de inscripción de candidatos se muestran solo cuando la Secretaría de Estado o el Registro de
        Votantes del condado las publican; al 28 de noviembre de 2026 ninguno había publicado fechas de 2028, y la página
        lo dice. Las reglas que muestra (la fecha límite de inscripción de 15 días, la inscripción el mismo día, el voto por
        correo y la preinscripción a los 16 años) siguen las páginas de esas oficinas y las enlazan. Fuera de California, la
        página muestra las contiendas federales con el mismo diseño y dice que las contiendas estatales y locales aún no
        están cubiertas.
      </p>

      <h2 id="ca-new-laws">Nuevas leyes de California</h2>
      <p>
        La lista tiene cada estatuto que la Secretaría de Estado asignó como capítulo en el año, en orden de
        capítulo, a partir de su Índice de capítulos, unido a la exportación masiva de la Oficina del Consejo
        Legislativo para la línea de asunto y los autores principales de cada proyecto. Nada se elige ni se
        clasifica, y no hay conteos por partido ni por autor. Las fechas siguen la regla que la Secretaría de Estado
        publica con la lista (Código de Gobierno, sec. 9600): un estatuto de la sesión ordinaria entra en vigor el
        1 de enero del año siguiente, salvo que fije una fecha posterior. Las leyes que la lista marca con A
        (asignación), E (elección), I (relacionada con el presupuesto), T (impuesto) o U (urgencia) normalmente
        entran en vigor al firmarse. No se lee una fecha posterior fijada en el texto de una ley; la página dice
        "salvo que la ley fije una fecha posterior" y enlaza el texto.
      </p>

      <h2 id="ca-floor-votes">Votaciones en el pleno de los legisladores de California</h2>
      <p>
        Cada votación nominal en el pleno de la Asamblea y del Senado de la sesión, con la posición de cada
        miembro, viene de la exportación masiva de la Oficina del Consejo Legislativo, actualizada a diario: el
        conteo, la moción y el resultado tal como se registraron, y el nombre del miembro como aparece en la
        votación. La página de un legislador muestra una votación cuando el nombre impreso para su cámara y
        distrito aparece en su nombre. Indica en cuántas votaciones participó, del total de la cámara en esta
        sesión, con la mediana de la cámara de votos no emitidos. El registro no dice por qué un miembro no votó,
        y la página tampoco. Aún no se incluyen las votaciones en comisiones.
      </p>

      <h2 id="ca-measure-votes">California: los votos de la Legislatura sobre medidas en la boleta</h2>
      <p>
        Para cada medida que la Legislatura puso en la boleta, la página de medidas lista cada votación en el pleno
        de la Asamblea y del Senado sobre su proyecto, de la más reciente a la más antigua, a partir de la
        exportación masiva de la Oficina del Consejo Legislativo (pubinfo): el conteo, la moción y el resultado tal
        como se registraron, la posición de cada miembro y el umbral. Los bonos y las enmiendas constitucionales
        legislativas necesitan dos tercios de los miembros de cada cámara (Const. de Cal. art. XVI, sec. 1; art.
        XVIII, sec. 1): 54 de 80 en la Asamblea y 27 de 40 en el Senado. El partido viene de la tabla de
        legisladores de esa sesión. En la página de un legislador, un voto se muestra cuando el miembro ocupaba el
        escaño de ese distrito en esa cámara en la fecha de la votación y el apellido impreso en la votación está en
        su nombre; si no, no se muestra en lugar de suponerlo. Por ahora son los únicos votos legislativos
        estatales del sitio, y solo de California.
      </p>

      <h2 id="ca-results">Resultados electorales de California</h2>
      <p>
        Los resultados de la elección general del 3 de noviembre de 2026 en California provienen de la Secretaría de
        Estado de California. Mientras los condados cuentan las boletas, son los resultados semioficiales que la
        Secretaría publica en electionresults.sos.ca.gov, leídos dos veces al día de la misma fuente pública de datos que
        usa ese sitio. Esas cifras cambian a medida que continúa el conteo, por lo que cada resultado indica cuándo la
        Secretaría lo actualizó por última vez. Los condados terminan su escrutinio oficial a más tardar el 3 de
        diciembre, y la Secretaría certifica los resultados el 11 de diciembre de 2026 en la Declaración del Voto
        (Statement of Vote). Cuando se publican las hojas de cálculo de la Declaración del Voto y abarcan todas las
        contiendas, el sitio suma los totales de los condados, los muestra en lugar de las cifras semioficiales e indica
        que los resultados están certificados.
      </p>
      <p>
        Se incluyen los ocho cargos estatales, los cuatro distritos de la Junta de Igualación, las medidas estatales, los
        20 distritos del Senado estatal en la boleta (los de número par; la Constitución de California escalona los
        períodos del Senado), los 80 distritos de la Asamblea y los 52 distritos de California en la Cámara de EE. UU. (ningún escaño de California en el Senado de EE. UU. estuvo en
        la boleta de 2026). Los nombres de los candidatos, el partido y los títulos de las medidas se muestran tal como
        los publica la Secretaría de Estado, en inglés. Civic Atlas no declara ganadores; muestra los votos y el
        porcentaje de cada candidato. California usó mapas congresionales nuevos en 2026, por lo que la página de un
        miembro muestra una contienda de 2026 solo cuando el nombre impreso en la boleta coincide con el nombre del
        miembro (sin tener en cuenta mayúsculas ni puntuación), nunca solo por el número de distrito. La página de un
        legislador estatal, y la búsqueda mientras se actualiza la lista de miembros de un nuevo período, muestran la
        contienda del escaño mismo, por distrito: la contienda pertenece al escaño, y la página no dice quién la ganó.
      </p>

      <h2 id="election-results">Resultados electorales</h2>
      <p>
        Las páginas de los miembros muestran cada elección general en la que el miembro fue candidato(a), y la página En la
        boleta muestra la proporción de votos de quien ocupa cada escaño, según resultados oficiales certificados. La fuente
        principal es la publicación Federal Elections de la FEC, que recopila los resultados certificados de cada estado para
        el Senado y la Cámara, incluidas las elecciones especiales, las segundas vueltas y las rondas de voto preferencial. La
        FEC la publica mucho después de la elección (Federal Elections 2022 apareció en 2025). Para un año que la FEC aún no
        ha publicado, los resultados provienen de las estadísticas de la elección presidencial y del Congreso de la Secretaría
        de la Cámara (Statistics of the Presidential and Congressional Election), publicadas unos meses después de la
        elección; 2024 proviene por ahora de la Secretaría. Un proceso mensual busca publicaciones nuevas y cambia un año al
        archivo de la FEC cuando aparece.
      </p>
      <p>
        Los nombres y partidos se muestran tal como aparecen: la FEC imprime "Apellido, Nombre" y códigos de partido (D, R,
        LIB, W para votos por escrito), y la Secretaría imprime nombres completos y nombres de partido. En Nueva York,
        Connecticut y otros estados donde un candidato puede presentarse en más de una línea de partido, se muestra cada
        línea y el total es el voto combinado del candidato. En el archivo de la FEC, el porcentaje es el publicado: la
        proporción de todos los votos emitidos en la contienda. La Secretaría solo publica votos, así que para esos años el
        porcentaje se calcula aquí, como los votos del candidato sobre todos los votos publicados para la contienda, sin
        contar los votos en blanco, nulos, de más ni de menos. Algunos estados no imprimen en la boleta a los candidatos sin
        oposición, por lo que no hay recuento de votos para ellos. El sitio no marca ganadores ni márgenes: la página En la
        boleta indica quién ocupó cada escaño después, según la lista oficial de miembros.
      </p>
      <p>
        Los miembros se asocian a los candidatos por su número de candidato de la FEC, el mismo que tienen los datos de los
        miembros. El archivo de la FEC da un número para cada candidato. Para los años de la Secretaría, los números provienen
        de la lista de la FEC de candidatos al Congreso en las boletas de la elección general, asociados dentro de la misma
        contienda por apellido (y nombre, o una diferencia de ortografía de una o dos letras). Cuando una fuente da un mismo
        número a dos candidatos de una contienda, el número queda solo con el candidato que es el miembro del Congreso al que
        pertenece; si no, se descarta, y esa contienda puede no aparecer en la página de ese miembro.
      </p>

      <h2 id="leadership">Liderazgo y elecciones del Presidente de la Cámara</h2>
      <p>
        Los cargos de liderazgo (Presidente de la Cámara o Speaker, líderes de bancada en el pleno, coordinadores o
        whips, Presidente pro tempore y funcionarios de las conferencias y bancadas de los partidos) provienen del
        conjunto de datos congress-legislators, de dominio público. Los títulos se muestran como allí se publican, en
        inglés, con la fecha de inicio de cada cargo. Un cargo cuenta como actual desde su fecha de inicio hasta su
        fecha de fin; si el conjunto de datos aún no indica fecha de fin, sigue como actual hasta que se actualice. Las
        páginas de los miembros y las tarjetas de búsqueda muestran solo los cargos actuales, con las mismas palabras
        para todos. Cada semana los líderes que se muestran se comparan con house.gov y senate.gov. Cuando el conjunto
        de datos está atrasado, corregimos el cargo según la página oficial, lo marcamos "actualizado según la página
        oficial de liderazgo" con un enlace, pedimos a los voluntarios del conjunto de datos que lo corrijan y quitamos
        nuestra corrección cuando lo hacen.
      </p>
      <p>
        Las elecciones del Presidente son votaciones nominales de la Cámara que el Secretario registra como "Election
        of the Speaker", desde 2023. Los miembros responden con un nombre, así que cada posición es un nombre tal como
        lo registró el Secretario, o "Present" o "Not Voting". Contamos las posiciones de cada votación y mostramos sin
        cambios el resultado registrado por el Secretario; en estas votaciones, ese resultado es el nombre con más
        votos, tenga o no la mayoría. Se elige Presidente con la mayoría de los votos emitidos por una persona por su
        nombre, así que también mostramos esa cifra, calculada a partir de los conteos. Las votaciones se numeran
        dentro de cada elección, que termina con la votación en la que un candidato recibió la mayoría. Los presidentes
        y miembros de mayor rango de la minoría de los comités salen de las listas de los comités en pleno del
        Congreso más reciente registrado.
      </p>

      <h2 id="polls">Encuestas de aprobación</h2>
      <p>
        Las encuestas de aprobación miden la opinión en el momento de la encuesta, no el historial de un funcionario,
        y así se indican dondequiera que aparecen. Los resultados varían según la encuestadora y el método (a quién se
        preguntó, cómo se le contactó, cómo se redactó la pregunta), así que cada resultado se muestra por separado,
        uno al lado del otro, con su encuestadora, fechas del trabajo de campo, tamaño y población de la muestra,
        margen de error, la pregunta tal como se publicó (en inglés) y un enlace a la publicación de la propia
        encuestadora. Nunca promediamos, combinamos ni ajustamos resultados, y las listas de funcionarios nunca se
        ordenan por aprobación a menos que el lector las ordene así; empiezan en orden alfabético.
      </p>
      <p>
        Las encuestas sobre miembros individuales se reúnen de la misma manera para cada estado (desde el 18 de diciembre de
        2026): en cada uno de los 50 estados buscamos preguntas de aprobación del trabajo de sus senadores de cada
        encuestadora que cumple la regla y encuesta allí, leemos las cifras en la publicación de la propia encuestadora y
        anotamos qué encuestadoras se revisaron aunque no se encontrara nada. Las preguntas de opinión favorable no cuentan.
        La mayoría de estas encuestas vienen de universidades de cada estado, que encuestan algunos estados a menudo y otros
        rara vez, así que la cobertura varía según el estado; la página de aprobación indica cuántos miembros tienen una
        encuesta que cumple la regla.
      </p>
      <p>
        <strong>Qué encuestadoras cumplen la regla.</strong> Una encuestadora cumple la regla si es miembro de la{" "}
        <a href="https://aapor.org/standards-and-ethics/transparency-initiative/">Iniciativa de Transparencia</a> de la
        Asociación Estadounidense de Investigación de la Opinión Pública (AAPOR), verificado en la lista actual de
        miembros de AAPOR, o si es Gallup o Pew Research Center, dos encuestadoras de larga trayectoria que publican
        sus métodos. La lista de miembros se copió de aapor.org el 4 de diciembre de 2026 y se guarda con su fecha en el
        archivo de datos de encuestas; se vuelve a verificar periódicamente, y una revisión semanal avisa cuando la última
        verificación tiene unos seis meses. Una encuestadora se agrega solo cuando figura en esa lista. La regla es la misma para todo funcionario y todo partido; ninguna encuestadora se agrega ni se
        excluye por sus resultados.
      </p>
      <p>
        <strong>Qué resultados se muestran.</strong> Solo resultados publicados con sus fechas de trabajo de campo y sus
        cifras de aprueba y desaprueba. El tamaño de muestra y el margen de error se muestran exactamente como los imprimió la encuestadora, con su propio término (por ejemplo, intervalo de credibilidad), y dicen "no indicado" cuando la publicación no los trae; lo mismo vale para la redacción de la pregunta ("Redacción de la pregunta no publicada").
        Para cada funcionario mostramos el resultado más reciente de cada encuestadora que cumple la regla cuyo trabajo
        de campo terminó en los últimos 12 meses; un resultado sale de la página automáticamente cuando es más antiguo,
        y una revisión semanal lo señala para actualizar la lista. Cuando una publicación informa resultados para más de un grupo (todos los adultos, votantes inscritos, votantes probables), se muestra cada grupo con cifras impresas de aprueba y desaprueba, cada uno con su propio tamaño de muestra y margen de error y en el mismo orden fijo para toda encuesta. Aprueba y desaprueba se muestran tal como los
        publicó la encuestadora, sin recalcular. Cada cifra se verifica con la publicación o el PDF de la propia
        encuestadora, no con la cobertura de prensa, y esa publicación se enlaza. Cuando no hay ninguna encuesta que
        cumpla la regla, la página lo dice con las mismas palabras para todo funcionario.
      </p>
      <p>
        El Congreso en su conjunto también tiene la tendencia de Gallup desde 1974, de la tabla de tendencia que
        publica Gallup, en una gráfica con cada medición en una tabla al lado. Las encuestas nunca se colocan junto a
        una votación específica. Todos los resultados están en la <Link to="/approval">página de encuestas de aprobación</Link>.
      </p>

      <h2 id="hearings">Audiencias y reuniones de comités</h2>
      <p>
        Las audiencias, sesiones de enmiendas y reuniones de trabajo de ambas cámaras provienen de los registros de
        reuniones de comités de Congress.gov, desde 2023, actualizados a diario: fecha, comité, lugar, video, documentos y
        los proyectos y nominaciones en la agenda. Las listas de testigos y los testimonios escritos aparecen solo en las
        audiencias de la Cámara. Los comités de la Cámara los presentan en el registro central; los comités del Senado los
        publican en sus propios sitios web, así que las páginas de audiencias del Senado enlazan allí. Los proyectos de una
        reunión son los que indica el registro, que puede no incluir todos los que se trataron.
      </p>
      <p>
        Cada reunión tiene su propia página con el título, la fecha, el comité, los testigos con el cargo y la organización
        tal como se publican, las declaraciones escritas, los documentos y el video. Cuando la Oficina de Publicaciones del
        Gobierno (GPO) ha impreso la transcripción de la audiencia, la página la enlaza en GovInfo (el enlace se arma con el
        número de expediente del registro de Congress.gov) y también desde Congress.gov. La <Link to="/hearings">lista de
        audiencias</Link> se puede filtrar por comité, cámara, Congreso, tipo y fecha, y buscar por la organización o el cargo
        que indicó un testigo, por ejemplo el nombre de una empresa, para hallar todas las audiencias en las que habló alguien
        de ella. La búsqueda lee las listas de testigos, así que cubre solo las audiencias de la Cámara; una audiencia del
        Senado no aparecerá aunque haya hablado alguien de la organización. No se buscan los nombres de los testigos.
      </p>
      <p>
        <strong>Miembros del comité en ese momento</strong> es la lista del comité para ese Congreso, de
        unitedstates/congress-legislators, con la mayoría y la minoría en orden alfabético por apellido, igual para ambas.
        Una lista no es asistencia: los comités no publican una lista oficial de asistencia. Quién hizo preguntas consta en la
        transcripción impresa, que la Oficina de Publicaciones del Gobierno suele publicar meses después. La página de cada
        miembro enlaza a las reuniones de los comités y subcomités de los que forma parte, de la misma manera para todos;
        esa lista muestra las reuniones de sus comités, no quién asistió ni participó.
      </p>

      <h2 id="map">El mapa</h2>
      <p>
        Las líneas de los distritos provienen de la Oficina del Censo: su archivo cartográfico de límites para el
        Congreso actual y sus archivos TIGER/Line de 2026 para el siguiente, recortados a la costa. Las líneas se
        simplifican para que el mapa cargue rápido, así que cerca de un límite el mapa puede diferir por una cuadra o
        algo así; la búsqueda por dirección usa las líneas exactas. Todos los distritos se dibujan del mismo color salvo que
        usted elija un sombreado (abajo); si no, el partido aparece solo junto a los nombres. El mapa de calles es de OpenFreeMap, basado en datos de
        OpenStreetMap; no necesita cuenta y no le enviamos nada sobre usted, aunque, como cualquier sitio web, recibe
        las solicitudes de las imágenes del mapa que muestra su navegador.
      </p>
      <p>
        Las cifras de cada distrito (población, edad mediana, ingreso del hogar, valor de la vivienda, educación y
        pobreza) son las estimaciones de 5 años de la Encuesta sobre la Comunidad Estadounidense de la Oficina del Censo.
        Son estimaciones de encuesta, así que cada una tiene un margen de error, y describen los años encuestados, no el
        presente. Los condados muestran cuántos residentes del distrito viven en cada uno. Las ciudades y pueblos se
        incluyen cuando su punto central está dentro del distrito; un distrito que queda dentro de una ciudad grande
        (como la mayor parte de Manhattan) muestra en cambio la ciudad que cubre la mayor parte de su territorio, marcada
        como parte. La Oficina del Censo aún no ha publicado cifras para las nuevas líneas de los estados que
        redibujaron sus distritos, así que esos distritos todavía no muestran ninguna.
      </p>
      <p>
        <strong>Dos vistas.</strong> El mapa geográfico muestra superficie, así que un distrito que cubre miles de millas
        cuadradas se ve mucho más grande que un distrito urbano con más o menos la misma cantidad de personas. La vista
        de población igual dibuja cada distrito de la Cámara como un hexágono del mismo tamaño, porque cada uno tiene
        aproximadamente la misma cantidad de personas: tras el Censo de 2020, cada miembro representa{" "}
        <a href="https://www.census.gov/newsroom/press-releases/2021/2020-census-apportionment-results.html">761,169 personas en promedio</a>{" "}
        (los distritos de distintos estados difieren algo porque los escaños son números enteros; dentro de un estado,
        los distritos se trazan con población casi igual). Las casillas se agrupan por estado y se ubican
        aproximadamente donde están los estados. El diseño es propio, hecho por un programa (scripts/maps/tiles.mjs) a
        partir de los archivos de límites del Censo: cada estado parte de un punto en una cuadrícula fija de posiciones
        relativas aproximadas (Washington arriba a la izquierda, Maine arriba a la derecha, Florida abajo a la derecha);
        el país se dibuja como un solo bloque sin huecos de 432 casillas alrededor de esos puntos; luego las casillas se
        reparten para que cada estado tenga exactamente tantas como escaños, lo más cerca posible de su punto y en una
        sola pieza, con Alaska y Hawái como bloques aparte abajo a la izquierda. Dentro de un estado, los distritos se
        asignan a las casillas de modo que su orden de norte a sur y de este a oeste siga el mapa. Es
        aproximado; las casillas vecinas no siempre son vecinas en el terreno. Los delegados sin voto (el Distrito de
        Columbia y los territorios) se muestran en una fila aparte, porque sus escaños no se asignan según la población.
        Los escaños del Senado son por estado (dos cada uno), no por persona, así que ninguna de las dos vistas se aplica
        al Senado.
      </p>
      <p>
        <strong>Sombreado.</strong> Desactivado por omisión. «Partido del representante actual» colorea cada distrito
        según el partido del miembro que ocupa el escaño hoy (D azul, R rojo, independientes y otros gris, con la letra
        en cada casilla y en la leyenda); muestra quién ocupa cada escaño, no qué tan reñida fue la votación, y un escaño
        cuyo nuevo período ya comenzó antes de que se actualice la lista de miembros se muestra en gris claro, como en
        actualización. «Personas por milla cuadrada» divide la población de cada distrito (la estimación de 5 años de la
        Encuesta sobre la Comunidad Estadounidense indicada arriba) por su superficie de tierra (el campo ALAND del
        archivo de límites del Censo con que se dibuja el mapa; no se cuenta el agua). Usa una sola escala verde en seis
        escalones, cada uno unas cinco veces el anterior, porque la densidad de los distritos va desde alrededor de una
        persona por milla cuadrada hasta decenas de miles. Para las líneas nuevas del 120.º Congreso, donde la Oficina
        del Censo no ha publicado cifras por distrito, cada distrito nuevo muestra la población de su estado dividida
        por su número de distritos.
      </p>

      <h2 id="electoral">La página del Colegio Electoral</h2>
      <p>
        Los votos electorales de cada estado y del Distrito de Columbia son la{" "}
        <a href="https://www.archives.gov/electoral-college/allocation">asignación de los Archivos Nacionales</a>, basada en el
        Censo de 2020 y vigente para las elecciones de 2024 y 2028 (538 en total; 270 es la mayoría). La cifra de cada estado
        se comprueba con sus escaños en la Cámara según la tabla de prorrateo de la Oficina del Censo, más dos. Los números
        cambian después del Censo de 2030, a partir de la elección de 2032, y la página se actualizará entonces.
      </p>
      <p>
        <strong>Personas por voto electoral.</strong> La población de un estado dividida por sus votos electorales. Para los 50
        estados, la población es la{" "}
        <a href="https://www.census.gov/data/tables/2020/dec/2020-apportionment-data.html">población de prorrateo de 2020</a>{" "}
        de la Oficina del Censo (residentes más empleados federales y militares, y sus familias, que viven en el extranjero,
        contados en su estado de origen), la misma cifra con la que se reparten los escaños de la Cámara. El Distrito de
        Columbia no tiene cifra de prorrateo, porque no tiene escaños en la Cámara que repartir, así que su fila usa su
        población residente del Censo de 2020 (689,545). El promedio nacional es el total de esas cifras (331,797,979) dividido
        por 538. "Comparado con el promedio nacional" es la cifra del estado dividida por ese promedio, con dos decimales; el
        puesto 1 es el estado con menos personas por voto electoral. La tabla empieza en orden alfabético. Son conteos del 1
        de abril de 2020, no estimaciones actuales, y la página solo describe la aritmética: no califica el sistema ni a
        ningún estado.
      </p>
      <p>
        <strong>Dos mapas.</strong> El mapa geográfico dibuja los archivos de límites estatales de la Oficina del Censo (los
        mismos del mapa de distritos), proyectados de modo que Alaska y Hawái quedan debajo del suroeste; los estados demasiado
        pequeños para una etiqueta interior se rotulan en una columna al este, unidos por una línea. El mapa según los votos
        electorales dibuja cada uno de los 538 votos como un hexágono del mismo tamaño, agrupados en un bloque conectado por
        estado, con el país como un solo bloque sin huecos y Alaska y Hawái aparte abajo a la izquierda. Lo hace el mismo
        programa que el mapa de población igual de la Cámara (scripts/maps/electoral.mjs, con scripts/maps/tiles.mjs), con el
        Distrito de Columbia entre Maryland y Virginia; es aproximado, y los vecinos en las casillas no siempre son vecinos en
        el terreno. Ningún mapa usa colores de partido salvo que usted elija los resultados presidenciales (abajo). El
        sombreado de "personas por voto electoral" usa una escala verde de seis escalones de 100,000 personas por voto electoral.
      </p>
      <p>
        <strong>Resultados presidenciales.</strong> Desactivados por defecto. Al elegirlos, cada estado se sombrea según el
        candidato que ganó su voto popular, con la letra del partido y el margen entre los dos candidatos principales impresos
        ("R+14": el porcentaje del primero menos el del segundo sobre todos los votos para Presidente en el estado, en puntos).
        Los escalones son menos de 5, de 5 a 10, de 10 a 20 y 20 puntos o más, más claros cuanto más reñido, en el mismo azul y
        rojo de las insignias de partido. Los resultados vienen de las recopilaciones oficiales de resultados certificados:
        las publicaciones <a href="https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/">Federal Elections</a>{" "}
        de la FEC (2016, 2020) y, hasta que la FEC publique 2024, las{" "}
        <a href="https://clerk.house.gov/member_info/electionInfo/2024/statistics2024.pdf">estadísticas de la elección de 2024</a> de la Secretaría de la Cámara.
        Maine y Nebraska dan un elector al ganador de cada distrito del Congreso; en el mapa según los votos electorales esas
        casillas muestran el ganador y el margen del propio distrito según los resultados certificados del estado cuando los
        tenemos (un estado cuyos resultados por distrito aún no se han cargado muestra su resultado estatal, con el reparto de
        votos electorales en su etiqueta). Las elecciones de 2016 y 2020 usaron la asignación del Censo de 2010, así que el mapa
        según los votos, cuyas casillas siguen la asignación actual, solo ofrece 2024; los años anteriores están en el mapa geográfico.
      </p>
      <p>
        <strong>Mapa por condado (próximamente).</strong> Un mapa con un círculo por condado, con el área proporcional a las
        boletas emitidas allí, usará los datos County Presidential Election Returns 2000-2024 del MIT Election Data and Science
        Lab (Harvard Dataverse, doi:10.7910/DVN/VOQCHQ, CC0), citados por versión, con enlaces a los resultados certificados de
        cada estado, porque ninguna fuente del gobierno recopila resultados por condado en todo el país.
      </p>
      <p>
        <strong>Cómo funciona.</strong> La explicación breve enlaza cada punto con la Constitución (Artículo II, Sección 1;
        Enmiendas 12, 20 y 23), los Archivos Nacionales, las leyes de Maine y Nebraska sobre sus electores por distrito, y la
        Ley de Reforma del Conteo Electoral de 2022 (Ley Pública 117-328, División P, Título I) tal como está en el título 3 del
        Código de EE. UU. Las fechas clave vienen del calendario oficial de los Archivos cuando se publica para la próxima
        elección; hasta entonces la página da las reglas de la ley en lugar de fechas.
      </p>

      <h2 id="new-lines">Su distrito desde el 3 de enero de 2027</h2>
      <p>
        En los estados cuyas líneas de la Cámara cambian con el 120.º Congreso (indicados en los archivos del mapa), la
        búsqueda por dirección también muestra en qué distrito estará la dirección desde el 3 de enero de 2027. El
        distrito actual viene del servicio de búsqueda de direcciones, como siempre. El nuevo también viene de ese
        servicio, que ubica la dirección en las líneas del 120.º Congreso; se consulta solo en esos estados y solo para una
        dirección completa. Si no responde, la página usa las líneas TIGER/Line de 2026 de la Oficina del Censo para el
        120.º Congreso, simplificadas como las dibuja el mapa: la búsqueda devuelve la ubicación de la dirección,
        redondeada a unos 10 metros, y cuando esa ubicación está a menos de 150 metros de otro distrito nuevo, la página
        nombra ambos y remite a la oficina electoral del condado en lugar de elegir uno. La ubicación no se guarda, no se
        registra, no se pone en enlaces guardados o compartidos ni se envía al mapa de calles. El mapa en «Ver las líneas
        anteriores y nuevas» dibuja esas líneas simplificadas. No se nombra a nadie como representante del nuevo distrito hasta que la lista oficial
        de miembros agregue los nuevos períodos después del 3 de enero.
      </p>

      <h2 id="accuracy">Cómo verificamos la exactitud</h2>
      <p>
        Cada semana, un programa elige datos al azar de este sitio (cómo votaron los miembros, quién patrocinó y copatrocinó
        proyectos, números de ley, ingresos de campaña) y compara cada uno con el registro original del Secretario de la Cámara,
        el Senado, GovInfo y la FEC. Toda diferencia se investiga, y los errores que encontramos se listan en la
        {" "}<Link to="/corrections">página de correcciones</Link>.
      </p>
      <AccuracyStatus />

      <h2 id="compare">Comparar dos miembros</h2>
      <p>
        La comparación cuenta las votaciones en que ambos miembros votaron Yea o Nay (Guilty o Not Guilty en juicios
        políticos) e informa con qué frecuencia coincidieron. Cuenta todo tipo de votación, incluidas las de procedimiento
        y las enmiendas, así que la cifra describe todos los votos registrados y no solo las aprobaciones finales. Se excluyen
        las votaciones en que alguno estuvo ausente o votó Present. Solo se pueden comparar miembros de la misma cámara,
        porque cada cámara vota por separado.
      </p>

      <h2 id="money">Finanzas de campaña</h2>
      <p>
        Los totales provienen de los informes de cada campaña a la Comisión Federal de Elecciones (FEC), por ciclo de dos
        años. Para el ciclo más reciente, la página de un miembro también muestra:
      </p>
      <ul className="plain">
        <li><strong>Dónde viven los donantes detallados:</strong> contribuciones detalladas de personas, separadas por el estado de la dirección del donante (totales por estado de la FEC). Solo se detallan los donantes que dan más de $200 en el ciclo, así que las donaciones pequeñas no se incluyen, y la dirección es donde vive el donante, no donde trabaja. Las direcciones militares y del extranjero cuentan como fuera del estado del miembro.</li>
        <li><strong>Contribuciones por monto:</strong> dinero de personas, agrupado según el monto de cada donación. Las donaciones de menos de $200 no tienen que detallarse, así que se muestran como un solo total.</li>
        <li><strong>Empleadores de los donantes:</strong> los empleadores que las personas donantes escribieron en sus formularios, ordenados por total. Las empresas no pueden contribuir directamente a campañas federales; estas son donaciones de personas. Las entradas que no nombran un empleador (Retired, Self-employed, Not employed, Homemaker, Student, Information requested, N/A y vacías) se excluyen de la lista.</li>
        <li><strong>PAC y otros comités:</strong> los comités (PAC, comités de partido y comités de otros candidatos) que más dieron a la campaña en el ciclo, con el total de cada uno. Los totales provienen del archivo masivo de la FEC de contribuciones de comités a candidatos, según lo informa el comité donante, y se actualizan cada semana; la página indica la fecha en que la FEC actualizó el archivo por última vez. Se cuentan: contribuciones directas y en especie (tipos de transacción 24K y 24Z de la FEC) a los comités principal o autorizados del candidato, incluidas las partidas de memorando que el comité donante anota para la campaña, como recomienda la FEC para sus datos masivos. Se restan los reembolsos y las contribuciones anuladas que el comité donante informa como montos negativos; un reembolso que la campaña hizo y que el donante aún no ha informado no se resta. No se cuentan: gastos independientes (que aparecen en gasto externo), gastos coordinados de partido, donaciones a un comité conjunto de recaudación o a un PAC de liderazgo, partidas descritas como contribuciones asignadas (earmarks: dinero de personas que pasa por el comité, no del propio comité), ni transferencias entre los propios comités de un candidato. Como las cifras son los informes de los comités donantes, pueden diferir de los ingresos que informa la campaña por cuestiones de fechas. Los límites federales mantienen las donaciones de cada comité en unos pocos miles de dólares por elección, así que muchos comités empatan; los empates se listan en orden alfabético.</li>
        <li><strong>Gasto externo:</strong> dinero que gastan grupos como los super PAC para apoyar al candidato u oponerse a él sin coordinar con la campaña, según lo informado a la FEC.</li>
      </ul>
      <p>Aquí no se nombra a ningún donante individual, y las reglas de la FEC prohíben usar los nombres de donantes para pedir contribuciones o con fines comerciales.</p>

      <h3 id="money-rules">Reglas para las cifras de dinero</h3>
      <ul className="plain">
        <li><strong>El dinero nunca se coloca junto a un voto.</strong> El dinero de campaña y los votos aparecen en secciones separadas, y ninguna página ni frase vincula una contribución con un voto, un proyecto de ley o una postura ("recibió X antes de votar sobre Y"). Los registros muestran cuándo se dio el dinero y cómo votó un miembro; no muestran por qué, y el sitio no sugiere una razón.</li>
        <li><strong>Proporciones y medianas, no solo totales.</strong> Un total por sí solo es difícil de interpretar: las campañas al Senado cuestan más que las de la Cámara, y algunos escaños se disputan más que otros. Por eso las cifras también se dan como proporción de todo lo que recaudó la campaña, junto a la mediana de la cámara del miembro. La mediana es el valor del medio entre los miembros con voto que tienen totales registrados; los delegados y el comisionado residente aparecen en la lista pero no se cuentan, y un miembro sin datos en una columna queda fuera de la mediana de esa columna.</li>
        <li><strong>Un ciclo, una campaña, igual para todos.</strong> La comparación de miembros en la <Link to="/money">página de dinero de campaña</Link> y la tabla "De dónde vino el dinero" de las páginas de miembros usan el ciclo de dos años más reciente cuya elección general ya pasó. Cada miembro aparece con su campaña para la cámara en la que sirve. Una campaña a otro cargo en el mismo ciclo (por ejemplo, un miembro de la Cámara que se postula al Senado) se indica, sin sumarla, porque el dinero puede pasar entre los comités de un candidato y se contaría dos veces. Cuando la FEC registra un mismo comité bajo dos identificadores de candidato con totales idénticos, se cuenta una vez.</li>
        <li><strong>Las categorías son las de la FEC.</strong> Los empleadores de los donantes se muestran tal como se escribieron en los formularios, y los comités con los nombres y categorías que registra la FEC. El sitio no clasifica a los donantes en industrias propias ni de otras organizaciones.</li>
        <li><strong>El orden se ofrece, no se impone.</strong> La tabla de comparación se abre en orden alfabético; cualquier columna puede ordenarse, y los filtros por cámara, estado y partido se aplican igual para todos.</li>
        <li><strong>Lo vacío se indica.</strong> "Nada declarado" significa que los informes no muestran nada en esa línea. "No recopilado" significa que el sitio aún no tiene ese detalle para la campaña.</li>
      </ul>
      <p><strong>Cifras en las páginas de miembros y en la tabla de comparación:</strong></p>
      <ul className="plain">
        <li><strong>Recaudado</strong> son los ingresos totales del comité de campaña, incluidas transferencias de sus comités conjuntos de recaudación y cualquier préstamo. <strong>De PAC</strong> son contribuciones de comités de acción política y otros comités que no son de partido; <strong>de comités de partido</strong> son contribuciones de comités de partido (el gasto coordinado del partido no es una contribución y no se incluye). Las <strong>contribuciones del propio candidato</strong> son donaciones de sus fondos personales; los <strong>préstamos del candidato</strong> y <strong>otros préstamos</strong> se muestran aparte una vez recopilados. <strong>Deudas</strong> es lo que la campaña declaró deber al cierre de su informe más reciente. Todo proviene de los totales por candidato de la FEC.</li>
        <li><strong>Donaciones de $200 o menos</strong> son contribuciones no detalladas de personas, de los ingresos por monto de la FEC. <strong>Donaciones detalladas del propio estado</strong> es la proporción del dinero individual detallado (donantes que dieron más de $200 en el ciclo) con dirección en el estado del miembro.</li>
        <li><strong>Gasto externo</strong> suma los gastos independientes a favor y en contra del candidato según los datos procesados del Anexo E de la FEC, que pueden ir por detrás de los informes de 24 y 48 horas presentados en las semanas previas a una elección.</li>
      </ul>
      <p><strong>Lo que estas cifras no pueden mostrar:</strong> quién dio $200 o menos; quién financia a grupos que no divulgan a sus donantes, como las organizaciones 501(c)(4) y 501(c)(6); quién financia una LLC o entidad sin fines de lucro que da a un super PAC; el PAC de liderazgo de un miembro (un comité aparte, aún no incluido en este sitio); el gasto coordinado de los partidos; y todo lo presentado después de la fecha "hasta" de cada fila. La comparación se reconstruye cada semana después de los trabajos de la FEC. <Link to="/money#not-disclosed">Más sobre lo que no se divulga</Link>.</p>

      <h3 id="employer-lookup">Buscar un empleador o el PAC de una empresa</h3>
      <ul className="plain">
        <li><strong>Qué suma la búsqueda de empleadores.</strong> Para el comité de campaña principal de cada miembro en funciones (de la cámara en la que sirve), en el último ciclo con dinero y el anterior, cada total por empleador de las contribuciones individuales detalladas de la FEC (Anexo A de OpenFEC por empleador), tal como lo escribió el donante. Las listas se leen de la FEC durante varios días cuando comienza un ciclo y se vuelven a leer cada semana para el último ciclo; la página indica cuántos comités por ciclo se han leído. El total de donaciones detalladas de personas de cada comité (totales de comités de la FEC) se muestra junto al total del empleador para poder leer uno frente al otro.</li>
        <li><strong>Los límites de la FEC.</strong> Los totales por empleador cubren solo las contribuciones detalladas: las de donantes que dieron más de $200 al comité en el ciclo. Las donaciones menores no tienen empleador registrado. El empleador es texto escrito por el propio donante, así que una misma empresa aparece con muchas variantes ("NVIDIA", "Nvidia Corp.", "NVIDIA CORPORATION"), errores de ortografía y nombres de filiales, y algunos donantes lo dejan en blanco o escriben otra cosa.</li>
        <li><strong>Las variantes nunca se combinan en silencio.</strong> La búsqueda lista todas las variantes que contienen el texto escrito. Aquellas en las que las palabras escritas aparecen como palabras completas y consecutivas (sin distinguir mayúsculas ni puntuación) comienzan marcadas; las demás se listan sin marcar. La tabla suma exactamente las variantes marcadas, y cada una tiene su casilla. No se guardan las entradas que no nombran un empleador (Retired, Self-employed, Not employed, Homemaker, Student, Information requested, N/A y espacios en blanco).</li>
        <li><strong>Personas, no empresas.</strong> Las empresas no pueden dar a campañas federales. Las cifras son donaciones de personas, que dan su propio dinero; la FEC no verifica el empleador que indican, y una persona que indica un empleador no actúa en su nombre. En este sitio no se nombra a ningún donante; cada fila enlaza a los registros detallados de la propia FEC para ese comité y variante. Las reglas de la FEC prohíben usar los nombres de donantes para solicitar contribuciones o con fines comerciales.</li>
        <li><strong>PAC.</strong> La búsqueda de PAC halla los comités cuyo nombre u organización conectada (como los registra la FEC) contiene el texto escrito, con el archivo maestro de comités de la FEC; las categorías de comité y de organización que se muestran son los códigos de la propia FEC. Las donaciones salen del archivo masivo de la FEC de contribuciones de comités a candidatos, con las mismas reglas que la lista de PAC de la página del miembro (contribuciones directas y en especie a los comités principales o autorizados del candidato, reembolsos netos, sin entradas de fondos canalizados). Solo se pueden buscar los comités cuyo registro en la FEC indica una organización conectada, lo que deja fuera a la mayoría de los super PAC y PAC de liderazgo. El PAC de una empresa es un comité aparte financiado por personas, no la empresa misma.</li>
        <li><strong>Solo dinero, igual para todos los miembros.</strong> Las tablas se pueden ordenar y se abren en orden alfabético, con las mismas columnas y palabras para todos los miembros. Ninguna de las dos búsquedas muestra votos ni audiencias, y ninguna página de audiencia o de votación muestra dinero; nada en el sitio vincula una contribución con un voto, un proyecto o una audiencia.</li>
      </ul>

      <h3 id="money-compare">Comparar un grupo de miembros con un empleador o un PAC</h3>
      <ul className="plain">
        <li><strong>Qué es la herramienta.</strong> <Link to="/money/compare">La página de comparación</Link> permite elegir un grupo de miembros y un empleador o el PAC de una empresa, y muestra las mismas cifras de dinero que las búsquedas de arriba para esos miembros. El sitio nunca pone dinero junto a una audiencia o una votación por su cuenta; esta página lo hace solo porque el lector armó la comparación, y el enlace de la barra de direcciones reproduce la vista. La página de la audiencia y la búsqueda de empleadores siguen sin mostrar nada de lo otro.</li>
        <li><strong>El grupo.</strong> O bien el comité de una audiencia en ese momento, listado exactamente como lo lista la página de la audiencia (la lista del subcomité en una reunión de subcomité, y si no la del comité pleno, para el Congreso de la reunión cuando está registrado), o bien un comité o subcomité en un Congreso. Cada miembro de la lista es una fila, incluidos los que no recibieron nada, en orden alfabético por apellido salvo que el lector ordene por una columna. Ser miembro de un comité no es asistir; el registro de la reunión no dice quién asistió.</li>
        <li><strong>El dinero.</strong> El mismo alcance que las búsquedas: el comité de campaña principal de cada miembro para la cámara en la que sirve, en el último ciclo con dinero y el anterior. Para un empleador, el lector marca las variantes exactamente como en la búsqueda (nada se combina por él), y el monto son las contribuciones detalladas de personas que indicaron esas variantes, con el número de donaciones y, como contexto, el total de contribuciones individuales detalladas del comité. Para un PAC, el monto es lo que los comités marcados reportaron haber dado al comité del miembro, neto de reembolsos, con el total de la FEC de PAC y otros comités que no son de partido como contexto. La parte es el monto dividido por ese total de contexto. Cada monto enlaza a la búsqueda detallada de la propia FEC, como en las búsquedas. Un miembro cuyo comité aún no se ha leído en un ciclo muestra "No recopilado", no cero; esto importa mientras se cargan las listas de empleadores.</li>
        <li><strong>Cifras de contexto.</strong> Sobre la tabla, una fila da las cifras del grupo (miembros contados, cuántos recibieron algo, la mediana por miembro y el total) y otra da las mismas cifras para todos los miembros con voto en funciones de la cámara cuyo comité se ha leído, para que el lector vea si el grupo se ve distinto de la cámara. Las medianas incluyen a los miembros que no recibieron nada. Los delegados y el comisionado residente aparecen cuando están en el grupo, pero no se cuentan en las cifras de la cámara, como en las medianas de la tabla de dinero de campaña. Un grupo con miembros de ambas cámaras (un comité conjunto) recibe una fila por cámara.</li>
        <li><strong>Lo que la tabla no dice.</strong> La nota bajo ella es fija: las personas dan su propio dinero y ellas mismas escribieron el empleador; solo se incluyen las contribuciones detalladas (más de $200 por ciclo); las contribuciones pueden llegar antes o después de una audiencia y la tabla no muestra cuándo; ser miembro de un comité no es asistir. La página no tiene titular ni frase que relacione el dinero con una audiencia, con las preguntas de alguien o con una votación, y no destaca a ningún miembro. Una diferencia entre el grupo y la cámara no es prueba de que una cosa causó la otra.</li>
      </ul>

      <h2 id="white-house-notices">Avisos de la Casa Blanca sobre proyectos firmados y vetados</h2>
      <p>
        Congress.gov puede tardar varios días en publicar que el Presidente firmó un proyecto. La Casa Blanca publica
        un aviso el mismo día. Cada hora leemos esos avisos desde el mapa del sitio de la Casa Blanca y guardamos solo
        los números de los proyectos, la acción y la fecha impresa en el aviso, para proyectos que ya están en nuestro
        registro. Un aviso se muestra solo mientras Congress.gov no haya publicado la misma acción, y siempre lleva la
        indicación "según la Casa Blanca" con un enlace. No usamos las descripciones de cada proyecto que hacen los
        avisos. Cuando Congress.gov publica la acción, el registro muestra eso en su lugar.
      </p>

      <h2 id="appropriations">Qué leyes de gasto están vigentes</h2>
      <p>
        La página del presupuesto lista las 12 áreas regulares de asignaciones en el orden en que las lista la
        resolución de continuidad del año. Cada fila dice si el área tiene fondos para todo el año por una ley,
        fondos por una resolución de continuidad, o aún no tiene fondos. Las filas se mantienen a mano en un
        archivo, actualizado una vez por cada ley de fondos el día en que se promulga: el número de la ley, la
        división que financia cada área, y la fecha de fin de la resolución de continuidad tal como la dice la ley,
        con su condición en palabras sencillas y la sección citada. El código no calcula la fecha, porque leyes
        posteriores la cambian enmendando la anterior. La Tabla de Estado de Asignaciones del CRS en Congress.gov
        se enlaza para comparar. La página muestra la fecha, nunca una cuenta regresiva.
      </p>

      <h2 id="budget">Presupuesto federal</h2>
      <p>
        La página del presupuesto usa el Estado Mensual del Tesoro, Tabla 9 ("Resumen de ingresos por fuente y gastos por
        función"). Las cifras de cada año fiscal son los totales acumulados del estado de septiembre; el año en curso muestra
        el mes más reciente. Los gastos son el dinero realmente pagado, que difiere de lo que el Congreso asigna en un año dado.
        Las categorías y sus nombres son del Tesoro; algunas, como los ingresos compensatorios no distribuidos, se registran
        como montos negativos y reducen el total. "De cada $100" divide cada categoría entre el gasto total (o los ingresos).
        La gráfica año por año agrupa el gasto en las seis funciones más grandes en la mayoría de los años desde 2015
        (Seguro Social, Medicare, salud, intereses netos, seguridad de ingresos, defensa nacional) y todo lo demás, que es el
        gasto total menos esas seis. Su línea marca los ingresos totales.
      </p>
      <p>
        Las cifras de deuda vienen de Debt to the Penny: la deuda pública total, dividida en deuda en manos del público y
        tenencias intragubernamentales, el último día hábil de cada año fiscal y el día más reciente publicado. Ambos
        conjuntos de datos vienen de la API Fiscal Data de la Oficina del Servicio Fiscal y se reconstruyen cada mes, después
        de que se publica el estado.
      </p>
      <p>
        El superávit o déficit desde 1940 viene de las Tablas Históricas de la Oficina de Administración y Presupuesto (OMB),
        Tabla 1.3: ingresos, gastos y superávit o déficit en dólares de cada año, en dólares ajustados por inflación y como
        parte del producto interno bruto, tal como los publica la OMB. Solo se usan años reales; se omiten las estimaciones de
        la tabla para años posteriores. La OMB actualiza las tablas con cada presupuesto del presidente, así que su último año
        real puede ir detrás de las cifras del Tesoro de arriba.
      </p>
      <p>
        Debajo de esa gráfica, tres filas muestran quién era presidente y qué partido tenía la mayoría en el Senado y en la
        Cámara, en la misma escala de años fiscales. Las fechas de los presidentes vienen de la Casa Blanca; las mayorías, de
        las tablas de división partidista del Senado y del Historiador de la Cámara, tal como se organizó cada cámara,
        contando a los independientes con el partido con el que se agrupaban. Todos los partidos se dibujan igual. Las filas
        dan contexto sobre las fechas; no son una conclusión sobre quién causó un déficit.
      </p>
      <h2 id="lobbying">Cabildeo sobre proyectos</h2>
      <p>
        Según la Ley de Divulgación de Cabildeo, las firmas de cabildeo y las organizaciones que hacen cabildeo para sí mismas
        presentan un informe cada trimestre por cada cliente. El informe enumera los temas sobre los que hicieron cabildeo,
        a menudo nombrando proyectos por número. Las páginas de proyectos listan los clientes cuyos informes mencionan ese
        proyecto, las firmas que hicieron el cabildeo y los trimestres en que se informó.
      </p>
      <p>
        Los números de proyecto se leen del texto del informe (por ejemplo, "H.R. 4791" o "S.1462"). Cada número se empareja
        con el Congreso en funciones en el año del informe, y solo se conservan los proyectos que este sitio sigue. Un informe
        que nombra un proyecto solo por su título, sin número, no se cuenta. Cuando un informe se enmienda, solo se usa la
        versión más reciente.
        A veces un informe cita un proyecto con su número de un Congreso anterior (por ejemplo, "Equality Act
        (H.R. 5 / S. 393)" en un informe de 2023, números que la Equality Act tuvo en 2021–2022). Cuando el informe
        escribe el nombre de un proyecto junto a su número, ese nombre se compara con los títulos corto y oficial del
        proyecto que tiene ese número en el Congreso del año del informe; si son claramente distintos, el número no se
        enlaza a ese proyecto. La comparación no tiene en cuenta mayúsculas, puntuación, "the" ni un año al final, y
        acepta un nombre contenido en un título o que comparte la mayoría de sus palabras. Cuando no hay un nombre
        junto al número, decide solo el número, así que un informe que cita sin nombre un número de un Congreso
        anterior todavía puede emparejarse con el proyecto que hoy tiene ese número. Cada mención enlaza al informe,
        para que se pueda comprobar el texto.
      </p>
      <p>
        Un informe menciona el proyecto; no dice si el cliente lo apoyaba o se oponía, ni qué pidió. Los informes declaran
        ingresos o gastos para todo el informe, que abarca todos sus temas, así que este sitio no atribuye montos a proyectos
        individuales. Cada entrada enlaza al informe.
      </p>
      <p>
        Cada informe también enumera a los cabilderos que trabajaron en cada tema y cualquier cargo "cubierto" en el poder
        ejecutivo o legislativo que cada uno haya ocupado en los últimos 20 años. Las páginas de proyectos listan a esos
        cabilderos y sus cargos tal como se presentaron, para los temas que mencionan el proyecto. La redacción varía según
        quién presenta el informe, y algunas entradas no describen un cargo público; no las editamos ni emparejamos nombres
        con miembros del Congreso.
      </p>
      <p>
        Fuente: LDA.gov, administrado por el Secretario del Senado y el Secretario de la Cámara. La Oficina de Registros
        Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.
      </p>

      <h2 id="trades">Compraventa de acciones</h2>
      <p>
        Según la Ley STOCK, los miembros del Congreso deben informar cada compra, venta o intercambio de acciones, bonos y
        activos similares de más de $1,000 hechos por ellos, su cónyuge o sus hijos dependientes, dentro de los 30 días de
        enterarse y a más tardar 45 días después de la transacción. Estos informes se llaman Informes Periódicos de
        Transacciones (PTR).
      </p>
      <p>
        Las transacciones se muestran tal como se presentaron: el nombre del activo, el monto en el rango que exige la ley
        (las cifras exactas no se divulgan) y quién era el titular. "Días hasta el informe" cuenta desde la fecha de la
        transacción hasta la fecha en que se presentó el informe; se señala cuando son más de 45, porque ese es el límite
        de la ley. Los registros no muestran si se pagó o se perdonó una multa por demora. Cuando un informe indica una
        fecha de transacción posterior a su propia fecha de presentación, las fechas se muestran tal como se presentaron y
        no se cuentan en ningún sentido.
      </p>
      <p>
        La <Link to="/trades">página de operaciones bursátiles</Link> suma los mismos informes de todos los miembros
        en el período que usted elija, por miembro y por valor. Como cada operación se divulga solo como un rango
        (por ejemplo, de $1,001 a $15,000), cada total también es un rango: la suma de los límites inferiores hasta
        la suma de los superiores. Un rango presentado sin límite superior ("Más de $1,000,000") deja sin indicar el
        total superior, y la página lo dice. Las compras son "purchase"; las ventas son "sale" y "sale (partial)"; los
        intercambios se cuentan solo en las transacciones. Los períodos usan la fecha de la transacción tal como se
        presentó, y los que terminan hoy omiten fechas posteriores a hoy, que son errores de presentación. Un valor es
        su símbolo bursátil tal como se presentó o, si no hay, el nombre del activo con el espaciado normalizado; por
        lo tanto, una misma empresa presentada con nombres distintos y sin símbolo no se combina. Los miembros se
        listan de la A a la Z y los valores por número de transacciones, lo que ordena valores, no personas. Nada allí
        pone precio a una operación, mide un rendimiento ni la relaciona con un voto, una audiencia o una noticia. El plazo
        de 45 días está en la Ley STOCK, 5 U.S.C. § 13105(l).
      </p>
      <p>
        Los informes enmendados a menudo repiten transacciones de un informe anterior. Cada transacción se muestra una vez,
        desde el primer informe que la incluyó. Las transacciones que aparecen por primera vez en un informe enmendado nunca
        se cuentan como informadas después de 45 días, porque la fecha de una enmienda puede reflejar una corrección y no
        cuándo se divulgó la transacción. Los informes presentados en papel se enlazan pero no se detallan. La cobertura
        empieza en enero de 2023 (Congreso 118), igual que las votaciones y los proyectos. Los informes cuyo declarante no puede asociarse a un miembro que ejercía en ese momento o durante el año anterior (candidatos, por ejemplo) no aparecen en las páginas de miembros; se registran y se cuentan en el registro de actualizaciones.
      </p>
      <p>
        Por ley (5 U.S.C. § 13107), estos informes no pueden usarse con fines comerciales, salvo por medios de comunicación
        para informar al público, ni para determinar la calificación crediticia de alguien, ni para pedir dinero.
      </p>

      <h2 id="disclosures">Declaraciones financieras anuales</h2>
      <p>
        Los miembros del Congreso presentan cada año un informe anual de declaración financiera sobre el año calendario
        anterior, con vencimiento el 15 de mayo; pueden concederse prórrogas de hasta 90 días, y quien deja el cargo presenta un
        informe de terminación. La página de cada miembro muestra qué informes hay registrados, el año calendario que cubre cada
        uno, la fecha en que se presentó y un enlace al documento oficial, para todos los miembros de ambas cámaras. No muestra
        ni suma ningún activo, ingreso, deuda ni patrimonio neto, y no detalla nada de lo que contienen los informes. Las
        enmiendas aparecen como entradas propias con su propia fecha. Los tipos de presentación se muestran como los nombran las
        fuentes oficiales: anual, enmienda, nuevo declarante y terminación.
      </p>
      <p>
        <strong>Fuentes.</strong> Cámara: el índice anual de declaraciones financieras del Secretario de la Cámara
        (<code>{"{año}FD.xml"}</code>, leído de <code>{"{año}FD.zip"}</code>), que codifica cada presentación; los códigos usados son
        O (informe anual), A (enmienda), H (nuevo declarante) y T (terminación), cada uno comprobado con una presentación de
        ese tipo en el sitio del Secretario. El enlace lleva al PDF de la presentación en la carpeta pública del Secretario.
        Senado: la búsqueda de Declaraciones Financieras Electrónicas, tipo de informe "anual", que también enumera enmiendas
        y terminaciones; se enlaza la página de cada informe, y una presentación en papel enlaza a su copia escaneada. Las demás
        entradas del índice de la Cámara (informes de candidatos, informes periódicos de transacciones, solicitudes de prórroga,
        retiros, duplicados) no son informes anuales y no se muestran aquí; el proceso de operaciones bursátiles lee los informes
        periódicos. La cobertura empieza con las presentaciones de 2023, igual que el resto del sitio, y el proceso se ejecuta cada semana.
      </p>
      <p>
        <strong>Asociación con miembros.</strong> Una presentación se asocia a un miembro por el nombre del declarante (y, en la
        Cámara, el estado y el distrito) con la misma regla y la misma ventana que los informes de operaciones bursátiles: el
        miembro ocupaba un escaño en la fecha de presentación o lo dejó en el año anterior. Para la Cámara, la asociación también
        exige el prefijo "Hon." del Secretario o un nombre de pila que empiece como uno de los nombres del miembro, porque el
        índice también incluye a personal. Las presentaciones que no coinciden con nadie se registran y se cuentan en el
        registro de actualizaciones; no se muestran en las páginas de miembros.
      </p>
      <p>
        <strong>Qué significa "ninguno registrado".</strong> Para un miembro que ocupó un escaño en algún momento del último año calendario
        cuyo informe ya venció, la página dice "No hay informe anual registrado de ese año al" día de la última ejecución
        exitosa del proceso. Es una afirmación sobre la copia que este sitio tiene de los índices oficiales: el informe puede no
        haberse presentado, puede haber una prórroga vigente o el nombre puede no haber coincidido, por eso la página enlaza a la
        búsqueda oficial. La regla es la misma para todos los miembros. Hasta la primera ejecución del proceso, la página dice
        que los informes todavía no están cargados.
      </p>
      <p>
        Por ley (5 U.S.C. § 13107), estos informes no pueden usarse con fines comerciales, salvo por medios de comunicación
        para informar al público, ni para determinar la calificación crediticia de alguien, ni para pedir dinero. Civic Atlas
        los muestra de forma gratuita y sin fines comerciales. No se muestran cifras detalladas de los informes, y no se
        mostrarán hasta que se mida la proporción de presentaciones escaneadas por cámara y partido.
      </p>

      <h2 id="local-agendas">Agendas del Condado de Orange y "Su semana"</h2>
      <p>
        La agenda de la Junta de Supervisores se lee dos veces al día del sistema de agendas de la Secretaría de la Junta.
        Cada asunto se muestra como fue publicado, en inglés: su número, departamento, descripción, los distritos que
        menciona, cualquier cambio que anotó la Secretaría (aplazado, eliminado, título revisado) y un enlace a su informe
        y documentos. No se resume nada. "Mencionan su distrito" cuenta los asuntos que nombran su distrito de supervisor
        por número; los asuntos para todos los distritos se cuentan aparte.
      </p>
      <p>
        Lo que hizo la Junta viene del acta resumida de acciones de la Secretaría de las reuniones ordinarias y especiales
        recientes: cada asunto, cada moción tal como se imprimió y las líneas de votación (a favor, en contra, abstenciones,
        ausentes, excusados) tal como se registraron. Los conteos de votos de los supervisores suman esas líneas; un
        supervisor se cuenta solo donde el acta lo nombra, así que una moción que menciona solo a parte de la Junta cuenta
        solo a los nombrados. La tarjeta de cada supervisor muestra sus conteos, los asuntos de cada voto distinto de a
        favor y cuántas mociones mencionan solo a parte de la Junta sin nombrarlo. Algunas acciones, a menudo informes de
        sesiones a puerta cerrada, describen una votación en una oración ("on a vote of 3 to 2, with ... voting yes") en
        lugar de líneas de votación. Se muestran tal como se imprimieron y aparecen en la tarjeta de cada supervisor, pero
        no se cuentan, porque contarlas significaría sacar nombres de una oración.
      </p>
      <p>
        "Su semana" muestra lo que viene para los funcionarios de la dirección que buscó, con los mismos tipos de asuntos
        y la misma redacción para todos: audiencias de los comités en que están sus miembros del Congreso, la agenda del
        pleno de la Cámara, fechas estatales y del condado, y reuniones del concejo municipal. Se arma con los números de
        distrito guardados en su dispositivo o incluidos en el enlace de la página, nunca con una dirección. El archivo de
        calendario se crea en su navegador.
      </p>

      {/* Shown once accounts are on (src/lib/config.js), so this page describes the live site. */}
      {ACCOUNTS_ENABLED && <>
      <h2 id="accounts">Cuentas (opcionales)</h2>
      <p>
        Todo en este sitio funciona sin una cuenta. Una cuenta le permite ver en cualquier dispositivo los funcionarios y
        proyectos de ley que guarde, y elegir qué actualizaciones por correo desea. Inicia sesión con un enlace o un código que
        se envía a su correo{AUTH_GOOGLE_ENABLED ? ", o con Google" : ""}; no hay contraseña. La página de su cuenta tiene un
        botón para descargar todo lo que se describe abajo y otro para eliminarlo.
      </p>
      <p>Lo que guarda una cuenta, en la base de datos Supabase del sitio:</p>
      <ul className="plain">
        <li><strong>Registro de inicio de sesión:</strong> su correo electrónico, cuándo se creó la cuenta y cuándo inició sesión
          por última vez. Si inicia sesión con Google, también lo que Google comparte para iniciar sesión: el ID de su cuenta de
          Google, su nombre, su correo y el enlace a su foto de perfil.</li>
        <li><strong>Lo que usted guarda:</strong> los identificadores de los funcionarios y proyectos que decida guardar y, si
          lo desea, los distritos de una búsqueda: solo el estado y los números de distrito. Su dirección nunca se guarda, con
          o sin cuenta.</li>
        <li><strong>Opciones de correo:</strong> el correo semanal de votos, las novedades de proyectos y las fechas de
          elecciones (cada una desactivada hasta que usted la active), el estado para las fechas de elecciones, el idioma de los
          correos, y un registro de cada vez que activó o desactivó una y desde dónde (la página de su cuenta o un enlace para
          cancelar la suscripción).</li>
      </ul>
      <p>
        Solo usted puede ver o cambiar lo que guardó y sus opciones; la base de datos se lo niega a cualquier otra persona. El
        operador del sitio puede verlos en el panel de la base de datos, y no se comparten, no se venden ni se usan para nada
        distinto de lo que usted eligió. Mientras tenga la sesión iniciada, su navegador guarda la sesión en su almacenamiento
        local; al cerrar la sesión se borra. Una cuenta no trae cookies, anuncios ni rastreo, y las visitas se cuentan de la
        misma forma anónima que antes.
      </p>
      <p>
        Todavía no se envían correos. Cuando empiecen, recibirá solo los que haya activado, en el idioma que eligió, y cada uno
        tendrá un enlace para dejar de recibirlo sin iniciar sesión. Los correos de inicio de sesión los envía el servicio de
        correo de Supabase.
      </p>
      <p>
        <strong>Eliminar:</strong> "Eliminar mi cuenta", en la página de su cuenta, borra de inmediato de la base de datos la
        cuenta y todo lo guardado con ella. Pueden quedar copias en las copias de seguridad diarias de la base de datos por un
        máximo de 7 días; después desaparecen. Lo que su navegador recuerda por su cuenta (su última búsqueda) se queda hasta
        que lo borre en la página principal.
      </p>
      </>}

      <h2>De dónde vienen los datos</h2>
      <ul className="plain">
        <li><strong>Miembros, períodos, comités:</strong> el conjunto de datos de dominio público congress-legislators.</li>
        <li><strong>Votaciones nominales:</strong> el Secretario de la Cámara y Senate.gov, registradas tal como se publicaron.</li>
        <li><strong>Proyectos, copatrocinadores, resúmenes:</strong> registros GovInfo Bill Status de la Biblioteca del Congreso. Los resúmenes los escribe el Servicio de Investigación del Congreso, que es apartidista, y se publican en inglés.</li>
        <li><strong>Compraventa de acciones:</strong> Informes Periódicos de Transacciones del Secretario de la Cámara y del sistema electrónico de divulgación financiera del Senado.</li>
        <li><strong>Declaraciones financieras anuales:</strong> el índice y los informes del Secretario de la Cámara y del sistema electrónico de divulgación financiera del Senado; solo enlaces (<a href="#disclosures">detalles</a>).</li>
        <li><strong>Encuestas de aprobación:</strong> la publicación de cada encuestadora que cumple la regla, copiada a mano y verificada con ella (<a href="#polls">detalles</a>).</li>
        <li><strong>Finanzas de campaña:</strong> la Comisión Federal de Elecciones, totales por ciclo de dos años.</li>
        <li><strong>Votos electorales:</strong> los Archivos Nacionales; poblaciones de las tablas de prorrateo de 2020 de la Oficina del Censo (<a href="#electoral">detalles</a>).</li>
        <li><strong>Resultados electorales:</strong> las publicaciones Federal Elections de la FEC con resultados certificados, o las estadísticas electorales de la Secretaría de la Cámara hasta que la FEC publique un año (<a href="#election-results">detalles</a>).</li>
        <li><strong>Su distrito:</strong> Geocodio, con los límites de distritos de la Oficina del Censo. Su dirección se usa solo para la búsqueda y nunca la guardamos. Cuando las sugerencias de dirección están activas, lo que escribe en la casilla de dirección se envía a Google Places para sugerir direcciones.</li>
        <li><strong>Visitas:</strong> Cloudflare Web Analytics cuenta páginas vistas y visitas sin cookies y sin recopilar datos personales, así que no puede saber quién es usted ni si ya visitó el sitio antes.</li>
      </ul>
      <p>
        Los datos se actualizan automáticamente cada día (las finanzas de campaña, cada semana), y cada sección de la página
        de un miembro indica cuándo se actualizó. La cobertura empieza con el 118.º Congreso (enero de 2023).
      </p>

      <h2 id="corrections">Correcciones</h2>
      <p>
        Si algo aquí está mal, se corregirá y la corrección se anotará en el <Link to="/corrections">registro público de
        correcciones</Link>: la fecha, qué mostraba el sitio, qué muestra ahora, la fuente oficial y si la causa fue nuestro
        propio código, un conjunto de datos que leemos o el propio registro oficial. Cada entrada enlaza el cambio en el código
        público del sitio. El registro se guarda en el repositorio de código del sitio, así que no se puede editar sin que
        quede constancia pública, y también se publica como <a href="/data/corrections.json">datos</a>. Nuestras correcciones
        al conjunto de datos congress-legislators se listan automáticamente, indicando si las informamos al conjunto de datos
        y si este ya tiene el cambio. Para informar un error, abra un caso (issue)
        en <a href="https://github.com/christofogis/civic-atlas/issues/new">GitHub</a> o use "Informar un error en esta
        página" al pie de cualquier página.
      </p>
    </main>
  );
}
