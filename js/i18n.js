// All the text in the app. Each entry is [Spanish, English].
const T = {
  // Navigation
  navHome: ["Medir", "Measure"], navResult: ["Resultado", "Result"], navRoom: ["Salón", "Room"], navPlan: ["Plan", "Plan"],
  navListen: ["Escuchar", "Listen"], navNoise: ["Ruido", "Noise"], navSchool: ["Escuela", "School"], navReport: ["Informe", "Report"], navMethod: ["Método", "Method"],
  simulated: ["Ejemplo simulado", "Simulated example"], measured: ["Medición real", "Real measurement"],
  exampleName: ["Salón de ejemplo", "Example classroom"],

  // Measure
  title: ["¿Se entiende al profe desde la última fila?", "Can the back row understand the teacher?"],
  lead: ["Cuatro aplausos y un celular bastan para medir el eco de un salón, ver qué bancas oyen mal y calcular cómo arreglarlo.", "Four claps and a phone are enough to measure a classroom's echo, see which desks hear badly and work out how to fix it."],
  start: ["Medir mi salón", "Measure my classroom"], example: ["Explorar el ejemplo", "Explore the example"],
  privacy: ["El sonido se analiza en tu celular. Nunca se envía.", "Sound is analysed on your phone. It is never sent."],
  sceneHelp: ["Los puntos son el sonido, 14 veces más lento. Arrastra para girar el salón.", "The dots are sound, 14 times slower. Drag to turn the room."],
  stepRoom: ["Datos del salón", "About the classroom"], stepRoomHelp: ["Mide con cinta o a pasos: un paso largo es más o menos un metro.", "Use a tape measure or count steps: one long step is about a metre."],
  name: ["Nombre", "Name"], namePlaceholder: ["Salón 12", "Room 12"],
  length: ["Largo (m)", "Length (m)"], width: ["Ancho (m)", "Width (m)"], height: ["Alto (m)", "Height (m)"],
  stepClap: ["Cuatro aplausos", "Four claps"],
  tips: [["Vacía el salón y cierra puertas y ventanas.", "Deja el celular en una banca, a unos 3 metros de ti.", "Aplaude fuerte cada vez que la pantalla se ponga roja y quédate en silencio."], ["Empty the room and close doors and windows.", "Leave the phone on a desk, about 3 metres from you.", "Clap hard each time the screen turns red, then stay silent."]],
  record: ["Empezar a medir", "Start measuring"], stop: ["Cancelar", "Cancel"], upload: ["Usar un audio ya grabado", "Use a recording"],
  wait: ["Silencio…", "Quiet…"], clap: ["¡Aplaude!", "Clap!"], listenEcho: ["Escuchando el eco…", "Listening to the echo…"],
  badRoom: ["Revisa las medidas: largo y ancho de 2 a 40 m, alto de 2 a 15 m.", "Check the measurements: length and width from 2 to 40 m, height from 2 to 15 m."],
  errMic: ["No pude usar el micrófono. Dale permiso en el navegador o sube un audio ya grabado.", "I couldn't use the microphone. Allow it in the browser or upload a recording."],
  errNoMic: ["Aquí no se puede usar el micrófono. Sube un audio ya grabado o explora el ejemplo.", "The microphone isn't available here. Upload a recording or explore the example."],
  errFile: ["No pude leer ese archivo. Prueba con otro audio.", "I couldn't read that file. Try another recording."],
  errClaps: ["No escuché aplausos claros. Acércate un poco, aplaude más fuerte y vuelve a intentar.", "I didn't hear clear claps. Move a little closer, clap harder and try again."],
  errNoisy: ["Escuché {n} aplausos, pero el ruido tapó el eco. Cierra puertas y ventanas y vuelve a medir.", "I heard {n} claps, but noise covered the echo. Close doors and windows and measure again."],

  // Result
  resultOver: ["El eco dura {rt} segundos. Debería durar {target} o menos.", "The echo lasts {rt} seconds. It should last {target} or less."],
  resultOk: ["El eco dura {rt} segundos. Está dentro de lo recomendado.", "The echo lasts {rt} seconds. That is within the recommended limit."],
  margin: ["Margen de error: ± {m} s, con 95 % de confianza.", "Margin of error: ± {m} s, with 95 % confidence."],
  marginNone: ["Hacen falta al menos 3 aplausos buenos para calcular el margen de error.", "At least 3 good claps are needed to calculate the margin of error."],
  qGood: ["Medición confiable: sirvieron {used} de {claps} aplausos y casi no variaron.", "Reliable measurement: {used} of {claps} claps worked and they barely varied."],
  qFair: ["Medición aceptable: sirvieron {used} de {claps} aplausos. Repítela para estar seguro.", "Acceptable measurement: {used} of {claps} claps worked. Repeat it to be sure."],
  qPoor: ["Medición dudosa: tómala solo como una idea. Repítela con más silencio y aplausos más fuertes.", "Doubtful measurement: treat it as a hint. Repeat it with less noise and harder claps."],
  clipped: ["El micrófono se saturó. Aleja el celular un metro más y repite.", "The microphone was overloaded. Move the phone a metre further away and repeat."],
  processed: ["Tu celular está filtrando el sonido y eso puede acortar el eco medido. Compáralo con un audio de la app de grabadora.", "Your phone is filtering the sound, which can make the echo look shorter. Compare it with a file from your voice recorder app."],
  unusual: ["El salón es más grande que los que cubre la norma. Toma la meta de {target} s solo como referencia.", "This room is bigger than the ones the standard covers. Treat {target} s as a guide only."],
  save: ["Guardar medición", "Save measurement"], saved: ["Guardada", "Saved"],
  diagTitle: ["Diagnóstico", "Diagnosis"],
  diagEcho: ["El culpable es el eco. Poner material que absorba sonido es lo que más ayuda.", "Echo is to blame. Adding sound-absorbing material helps the most."],
  diagNoise: ["El culpable es el ruido. Cerrar puertas y ventanas o cambiar de salón ayuda más que poner material.", "Noise is to blame. Closing doors and windows or changing rooms helps more than adding material."],
  diagBoth: ["Eco y ruido afectan por igual. Conviene atender los dos.", "Echo and noise do similar harm. It is worth tackling both."],
  diagNone: ["Ni el eco ni el ruido causan un problema importante.", "Neither echo nor noise causes a serious problem."],
  diagNow: ["Hoy", "Today"], diagLessEcho: ["Sin exceso de eco", "Echo fixed"], diagLessNoise: ["Sin ruido", "Noise fixed"], diagAll: ["Con las dos cosas", "Both fixed"],
  diagNote: ["Claridad promedio de la voz en las bancas, de 0 a 100. Desde 60 se considera buena. Cuenta a {n} alumnos sentados.", "Average clarity of the voice at the desks, from 0 to 100. From 60 up is considered good. It counts {n} seated students."],
  paramTitle: ["Parámetros acústicos", "Acoustic parameters"],
  paramNote: ["Promedio de 500, 1000 y 2000 Hz.", "Average of 500, 1000 and 2000 Hz."],
  pRt: ["Tiempo de reverberación (T20)", "Reverberation time (T20)"], pRtD: ["Lo que tarda el sonido en bajar 60 dB.", "How long sound takes to drop 60 dB."],
  pT30: ["Reverberación, tramo largo (T30)", "Reverberation, longer range (T30)"], pT30D: ["Si se parece al T20, el sonido se apaga parejo.", "If it is close to T20, the sound fades evenly."],
  pEdt: ["Caída temprana (EDT)", "Early decay time (EDT)"], pEdtD: ["El eco que más se nota al oír hablar a alguien.", "The echo you notice most while someone speaks."],
  pC50: ["Claridad (C50)", "Clarity (C50)"], pC50D: ["Sonido útil contra sonido tardío. Mayor que 0 favorece a la voz.", "Useful sound against late sound. Above 0 favours speech."],
  pD50: ["Definición (D50)", "Definition (D50)"], pD50D: ["Parte del sonido que llega en los primeros 50 ms.", "Share of the sound that arrives in the first 50 ms."],
  pTs: ["Tiempo central (Ts)", "Centre time (Ts)"], pTsD: ["Momento promedio en que llega la energía.", "Average moment when the energy arrives."],
  pA: ["Absorción del salón (A)", "Room absorption (A)"], pAD: ["Metros cuadrados de absorbente perfecto a los que equivale.", "Square metres of perfect absorber it is worth."],
  pRc: ["Distancia crítica", "Critical distance"], pRcD: ["Más lejos que esto, el eco es más fuerte que la voz directa.", "Beyond this, echo is louder than the direct voice."],
  pRange: ["Rango útil", "Usable range"], pRangeD: ["Diferencia entre el aplauso y el ruido. Hacen falta 35 dB.", "Gap between the clap and the noise. 35 dB is needed."],
  curveTitle: ["Cómo se apaga el sonido", "How the sound fades"],
  curveNote: ["En rojo, la voz media (1000 Hz); en gris, las demás frecuencias. La línea punteada es un salón con {target} s.", "In red, mid speech (1000 Hz); in grey, the other frequencies. The dashed line is a room with {target} s."],
  bandTitle: ["Eco por frecuencia", "Echo by frequency"], bandNote: ["Los aplausos tienen poco sonido grave, así que 125 y 250 Hz son menos precisos.", "Claps have little low sound, so 125 and 250 Hz are less precise."],
  limit: ["límite {target} s", "limit {target} s"], seconds: ["segundos", "seconds"],
  spectroTitle: ["Radiografía de un aplauso", "X-ray of one clap"],
  spectroNote: ["Tiempo hacia la derecha ({s} s), tono hacia arriba (de 100 a 8000 Hz). Lo claro es más fuerte: mientras más larga la estela, más eco.", "Time runs right ({s} s), pitch runs up (100 to 8000 Hz). Brighter is louder: the longer the trail, the more echo."],
  spectroGone: ["Solo está disponible en la medición recién hecha.", "Only available for the measurement just made."],

  // Room
  roomTitle: ["El salón, banca por banca", "The classroom, desk by desk"],
  before: ["Como está", "As it is"], after: ["Con el plan", "With the plan"], clapAgain: ["Repetir aplauso", "Clap again"],
  mapHard: ["En {hard} de {total} bancas la voz no llega clara.", "At {hard} of {total} desks the voice is not clear."],
  mapNone: ["En las {total} bancas la voz llega clara.", "The voice is clear at all {total} desks."],
  mapAll: ["En las {total} bancas la voz no llega clara.", "At all {total} desks the voice is not clear."],
  mapHelp: ["Toca una banca para ver su detalle. Arrastra al profe, o muévelo con las flechas del teclado.", "Tap a desk to see its details. Drag the teacher, or move them with the arrow keys."],
  teacher: ["Profe", "Teacher"], board: ["Pizarrón", "Board"], resetTeacher: ["Regresar al centro", "Back to the centre"],
  excellent: ["Excelente", "Excellent"], good: ["Bien", "Good"], fair: ["Regular", "Fair"], poor: ["Mal", "Poor"], bad: ["Muy mal", "Bad"],
  desk: ["Fila {row}, banca {col}", "Row {row}, desk {col}"], deskInfo: ["{cat}: {sti} de 100, a {d} m del profe.", "{cat}: {sti} out of 100, {d} m from the teacher."],
  hearDesk: ["Escuchar desde aquí", "Hear it from here"],
  bestSeat: ["Para quien oye menos, la mejor banca es la {seat}, con {sti} de 100.", "For someone who hears less well, the best desk is {seat}, with {sti} out of 100."],
  bestSeatName: ["{col} de la fila {row}", "desk {col} in row {row}"],
  class: ["Durante la clase", "During class"],
  noise: ["Ruido de fondo", "Background noise"], quiet: ["Silencio", "Quiet"], normal: ["Algo de ruido", "Some noise"], loud: ["Mucho ruido", "Very noisy"],
  voice: ["Voz del profe", "Teacher's voice"], vNormal: ["Normal", "Normal"], vRaised: ["Fuerte", "Raised"], vAmplified: ["Micrófono", "Microphone"],
  students: ["Alumnos sentados", "Seated students"],
  studentsNote: ["La gente también absorbe sonido: con el salón lleno el eco baja a {rt} s.", "People absorb sound too: with the room full the echo drops to {rt} s."],

  // Plan
  planTitle: ["Plan de arreglo", "Repair plan"], planOk: ["El eco ya está dentro de lo recomendado. Este salón no necesita material.", "The echo is already within the recommended limit. This room needs no material."],
  planLead: ["Hay que sumar {a} m² de absorción para llegar a {target} s.", "The room needs {a} m² more absorption to reach {target} s."],
  goal: ["Qué buscas", "What you want"], goalArea: ["Usar menos material", "Use less material"], goalCost: ["Gastar menos", "Spend less"],
  budget: ["Presupuesto (opcional)", "Budget (optional)"], solve: ["Calcular el mejor plan", "Work out the best plan"], clear: ["Vaciar", "Clear"],
  needPrices: ["Escribe el precio por m² de los materiales que puedas conseguir.", "Enter the price per m² of the materials you can get."],
  notReached: ["Con estos límites no se llega a la meta, pero esto es lo mejor que se puede lograr.", "The target can't be reached within these limits, but this is the best possible result."],
  colMaterial: ["Material", "Material"], colAbsorbs: ["Absorbe", "Absorbs"], colPrice: ["Precio por m²", "Price per m²"], colArea: ["Cantidad (m²)", "Amount (m²)"],
  curtain: ["Cortina gruesa de algodón, a 13 cm del muro", "Thick cotton curtain, 13 cm from the wall"], lightCurtain: ["Cortina ligera, a 9 cm del muro", "Light curtain, 9 cm from the wall"],
  panel: ["Panel de lana de roca de 5 cm, forrado de tela", "5 cm rock wool panel, covered in fabric"], felt: ["Fieltro de 5 mm pegado al muro", "5 mm felt glued to the wall"],
  tile: ["Plafón acústico", "Acoustic ceiling tile"], plaster: ["Aplanado acústico de 2.5 cm en el techo", "2.5 cm acoustic plaster on the ceiling"],
  carpet: ["Alfombra gruesa con bajoalfombra", "Thick carpet with underlay"], thinCarpet: ["Alfombra delgada", "Thin carpet"],
  walls: ["Muros", "Walls"], ceiling: ["Techo", "Ceiling"], floor: ["Piso", "Floor"], fits: ["{place}: {used} de {max} m²", "{place}: {used} of {max} m²"],
  outEcho: ["Eco", "Echo"], outClear: ["Bancas con voz clara", "Desks with a clear voice"], outArea: ["Material", "Material"], outCost: ["Costo", "Cost"], noPrice: ["Faltan precios", "Prices missing"],
  fromTo: ["{a} → {b}", "{a} → {b}"],
  planBands: ["Eco por frecuencia, antes y después", "Echo by frequency, before and after"], planBandsNote: ["Rojo: como está. Verde: con el plan.", "Red: as it is. Green: with the plan."],
  safety: ["Es una estimación. Empieza con una parte y vuelve a medir. Usa materiales que no se quemen fácil y no tapes salidas ni ventilación.", "This is an estimate. Start with part of it and measure again. Use materials that don't burn easily, and never cover exits or vents."],

  // Listen
  listenTitle: ["Escúchalo desde cualquier banca", "Hear it from any desk"], listenHelp: ["Usa audífonos. La voz es la misma; solo cambia el salón.", "Use headphones. The voice is the same; only the room changes."],
  listenFrom: ["Estás en: {seat}. Puedes cambiar de banca en la vista Salón.", "You are at: {seat}. Change desks in the Room view."],
  hearDry: ["Junto al profe", "Next to the teacher"], hearBefore: ["En la banca, como está", "At the desk, as it is"], hearAfter: ["En la banca, con el plan", "At the desk, with the plan"],
  ownVoice: ["Grabar mi voz (6 s)", "Record my voice (6 s)"], ownRecording: ["Habla cerca del celular…", "Speak close to the phone…"], ownReady: ["Listo: ahora suena tu voz.", "Done: now it plays your voice."], robot: ["Voz sintética de ejemplo.", "Synthetic example voice."],
  testTitle: ["Prueba de escucha", "Listening test"], testHelp: ["Oirás 12 frases: 6 en el salón como está y 6 con el plan, revueltas. Elige la palabra que oíste.", "You will hear 12 sentences: 6 in the room as it is and 6 with the plan, shuffled. Pick the word you heard."],
  testStart: ["Empezar la prueba", "Start the test"], testAgain: ["Repetir la prueba", "Take it again"], testReplay: ["Escuchar otra vez", "Play again"], testStep: ["Frase {n} de {total}", "Sentence {n} of {total}"],
  testScore: ["Como está: {a} de 6. Con el plan: {b} de 6.", "As it is: {a} of 6. With the plan: {b} of 6."],
  testNote: ["Son pocas frases y una voz sintética: sirve para sentir la diferencia, no para medir el oído de nadie.", "It is a few sentences with a synthetic voice: it shows the difference, it does not test anyone's hearing."],

  // Noise
  noiseTitle: ["Semáforo de ruido", "Noise traffic light"], noiseHelp: ["Proyéctalo durante el trabajo en equipo. Primero mide 3 segundos de silencio y luego avisa cuando el grupo se pasa.", "Project it during group work. It first measures 3 seconds of silence, then warns when the class gets too loud."],
  noiseStart: ["Encender", "Turn on"], noiseStop: ["Apagar", "Turn off"], noiseFull: ["Pantalla completa", "Full screen"], noiseLimit: ["Avisar a partir de", "Warn from"],
  noiseAbove: ["{v} dB sobre el silencio", "{v} dB above silence"], noiseCal: ["Silencio, por favor…", "Silence, please…"], noiseOff: ["Apagado", "Off"], noiseOk: ["Buen volumen", "Good volume"], noiseNear: ["Cerca del límite", "Close to the limit"], noiseOver: ["Bajen la voz", "Too loud"],
  noiseStats: ["Tiempo encendido: {t}. Por encima del límite: {p} %.", "Time on: {t}. Above the limit: {p} %."],
  noiseNote: ["Un celular no es un sonómetro: por eso compara contra el silencio de tu salón y no da decibeles absolutos.", "A phone is not a sound level meter, so it compares against the silence in your room instead of giving absolute decibels."],

  // School
  schoolTitle: ["Toda la escuela", "The whole school"], schoolHelp: ["Los salones que más se pasan del límite van primero. Mide de nuevo el mismo salón, con el mismo nombre, para comprobar un arreglo.", "Rooms furthest above the limit come first. Measure the same room again, with the same name, to check a repair."],
  schoolEmpty: ["Todavía no hay mediciones guardadas. Mide un salón y guárdalo desde Resultado.", "No measurements saved yet. Measure a room and save it from Result."],
  schoolSum: ["{over} de {total} salones se pasan del límite.", "{over} of {total} rooms are above the limit."],
  open: ["Abrir", "Open"], remove: ["Borrar", "Delete"], exportCsv: ["Descargar tabla (CSV)", "Download table (CSV)"], exportJson: ["Descargar respaldo", "Download backup"], importJson: ["Cargar respaldo", "Load backup"],
  importOk: ["Se agregaron {n} mediciones.", "{n} measurements added."], importBad: ["Ese archivo no es un respaldo de Palmada.", "That file is not a Palmada backup."],
  cmpBetter: ["Mejoró {p} % desde el {date}.", "Improved {p} % since {date}."], cmpWorse: ["Empeoró {p} % desde el {date}.", "Got {p} % worse since {date}."], cmpSame: ["Sin cambio claro desde el {date}: la diferencia cabe en el margen de error.", "No clear change since {date}: the difference is within the margin of error."],

  // Report
  reportTitle: ["Informe de acústica del salón", "Classroom acoustics report"], print: ["Imprimir o guardar en PDF", "Print or save as PDF"],
  rDate: ["Fecha", "Date"], rSize: ["Medidas", "Dimensions"], rVolume: ["Volumen", "Volume"], rMethod: ["Método", "Method"], rMethodV: ["{used} aplausos, celular, T20", "{used} claps, phone, T20"],
  rFreq: ["Frecuencia", "Frequency"],
  rVerdict: ["Conclusión", "Conclusion"], rPlan: ["Propuesta", "Proposal"], rBands: ["Resultados por frecuencia", "Results by frequency"], rMap: ["Claridad por banca", "Clarity by desk"],
  rPlanNone: ["No hay material en el plan.", "There is no material in the plan."], rPlanSum: ["Con esta propuesta el eco bajaría a cerca de {rt} s y la voz llegaría clara a {ok} de {total} bancas.", "With this proposal the echo would drop to about {rt} s and the voice would be clear at {ok} of {total} desks."],
  rLimits: ["Alcance: medición de orientación hecha con un celular sin calibrar. No sustituye un estudio profesional. El límite viene de la norma ANSI/ASA S12.60, de Estados Unidos, y se usa como referencia.", "Scope: a guidance measurement made with an uncalibrated phone. It does not replace a professional study. The limit comes from the United States standard ANSI/ASA S12.60 and is used as a reference."],
  rExample: ["Documento de muestra con datos simulados. No corresponde a un salón real.", "Sample document with simulated data. It does not describe a real classroom."], rSign: ["Nombre y firma", "Name and signature"],
  letterTitle: ["Carta para la dirección", "Letter to the principal"], letterHelp: ["Revisa los datos, ponle tu nombre y entrégala con el informe.", "Check the details, add your name and hand it in with the report."],
  copy: ["Copiar carta", "Copy letter"], copied: ["Copiada", "Copied"],
  letter: [`A la dirección de la escuela:

Medimos el eco de {name} ({l} × {w} × {h} m) con la app Palmada. Con el salón vacío, el sonido tarda {rt} segundos en apagarse. La norma ANSI/ASA S12.60 recomienda {target} segundos o menos en un salón de ese tamaño.

Según la estimación de la app, durante la clase la voz del docente no llega clara a {hard} de {total} bancas. Esto afecta más a quienes oyen menos y a quienes están aprendiendo el idioma.

{plan}

Es una medición hecha con celular, no un estudio profesional.

Atentamente,
______________________`, `To the principal:

We measured the echo in {name} ({l} × {w} × {h} m) with the Palmada app. With the room empty, sound takes {rt} seconds to die away. The ANSI/ASA S12.60 standard recommends {target} seconds or less in a classroom of that size.

According to the app's estimate, the teacher's voice does not arrive clearly at {hard} of {total} desks during class. This affects most the students who hear less well and those still learning the language.

{plan}

This was measured with a phone; it is not a professional study.

Sincerely,
______________________`],
  letterPlan: ["Proponemos colocar: {items}. Con eso, el eco bajaría a cerca de {after} segundos.{cost} Podemos empezar con una parte, volver a medir y comprobar si funciona.", "We suggest adding: {items}. That would bring the echo down to about {after} seconds.{cost} We can start with part of it, measure again and check whether it works."],
  letterCost: [" El costo estimado del material es de {cost}.", " The estimated cost of the material is {cost}."],
  letterOk: ["El salón está dentro de lo recomendado y no necesita material contra el eco.", "The room is within the recommended limit and needs no material against echo."],
  letterNoPlan: ["Pedimos que se revise qué material se podría colocar para reducir el eco.", "We ask the school to consider what material could be added to reduce the echo."],

  // Method
  methodTitle: ["Cómo funciona y qué tan exacto es", "How it works and how accurate it is"],
  method: [[
    ["Encontrar los aplausos", "La app busca subidas bruscas de sonido y separa cada aplauso de su eco."],
    ["Dividir en frecuencias", "Seis filtros de una octava, de 125 a 4000 Hz, separan los tonos graves de los agudos. El veredicto usa 500, 1000 y 2000 Hz, donde está gran parte de la voz."],
    ["Medir la caída", "Se suma la energía de atrás para adelante (método de Schroeder) y se ajusta una recta entre −5 y −25 dB. Su pendiente da el tiempo de reverberación."],
    ["Calcular el margen", "El resultado es la mediana de los aplausos. El margen de error usa la t de Student con 95 % de confianza."],
    ["Estimar la claridad", "Para cada banca se suman la voz directa, el eco y el ruido, y se calcula una versión simplificada del índice de transmisión del habla (STI)."],
    ["Buscar el mejor plan", "La fórmula de Sabine da la absorción que falta. El plan toma primero el material que más rinde: es el problema de la mochila fraccionaria."],
  ], [
    ["Find the claps", "The app looks for sudden jumps in sound and separates each clap from its echo."],
    ["Split into frequencies", "Six one-octave filters, from 125 to 4000 Hz, separate low tones from high ones. The verdict uses 500, 1000 and 2000 Hz, which carry much of the voice."],
    ["Measure the decay", "Energy is added up backwards (Schroeder's method) and a line is fitted between −5 and −25 dB. Its slope gives the reverberation time."],
    ["Work out the margin", "The result is the median of the claps. The margin of error uses Student's t at 95 % confidence."],
    ["Estimate clarity", "For each desk it adds direct voice, echo and noise, and calculates a simplified Speech Transmission Index (STI)."],
    ["Find the best plan", "Sabine's formula gives the missing absorption. The plan takes the most efficient material first: this is the fractional knapsack problem."],
  ]],
  formulas: ["Fórmulas", "Formulas"], fSabine: ["Sabine: V es el volumen y A la absorción.", "Sabine: V is the volume and A the absorption."], fMod: ["Cuánto sobrevive el ritmo de la voz, a F cambios por segundo.", "How much of the voice's rhythm survives, at F changes per second."], fClarity: ["Claridad: energía antes y después de 50 ms.", "Clarity: energy before and after 50 ms."],
  limitsTitle: ["Límites", "Limits"],
  limits: [[
    "La meta es la de la norma ANSI/ASA S12.60: 0.6 s en salones vacíos de hasta 283 m³ y 0.7 s hasta 566 m³. Es de Estados Unidos y aquí se usa como referencia.",
    "En salones simulados con otra librería, el error del eco fue menor a 2 %. Falta comparar contra mediciones profesionales en salones reales.",
    "El mapa supone un salón rectangular con eco parejo. Los niveles de voz y ruido son valores típicos, no mediciones.",
    "La absorción de cada material viene de tablas de laboratorio. Cada marca puede variar.",
  ], [
    "The target is the one in ANSI/ASA S12.60: 0.6 s in empty classrooms of up to 283 m³ and 0.7 s up to 566 m³. It is a United States standard, used here as a reference.",
    "In rooms simulated with another library, the echo error was under 2 %. A comparison with professional measurements in real classrooms is still missing.",
    "The map assumes a rectangular room with an even echo. Voice and noise levels are typical values, not measurements.",
    "The absorption of each material comes from laboratory tables. Each brand may differ.",
  ]],
  story: ["La historia de un aplauso", "The story of a clap (in Spanish)"],
  offline: ["Funciona sin internet después de abrirla una vez. Código abierto, licencia MIT.", "Works without internet after opening it once. Open source, MIT licence."],
};

export const LANGS = ["es", "en"];
export const TEXT = Object.fromEntries(LANGS.map((lang, i) =>
  [lang, Object.fromEntries(Object.entries(T).map(([key, pair]) => [key, pair[i]]))]));

export function fill(text, values = {}) {
  return text.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] : whole));
}
