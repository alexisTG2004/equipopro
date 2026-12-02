/* Datos de prueba: se cargan en IndexedDB la primera vez que se abre la app.
 * Las fechas se calculan relativas a hoy para que siempre haya un "próximo partido". */
(function () {
  function dia(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  const partidos = [
    { id: 'p1', jornada: 1, rival: 'Deportivo Halcones', fecha: dia(-21), hora: '09:00', cancha: 'Unidad Deportiva Norte, Cancha 2', local: true,  resultado: { gf: 3, gc: 1 } },
    { id: 'p2', jornada: 2, rival: 'Real Barrio FC',      fecha: dia(-14), hora: '11:00', cancha: 'Campo Los Pinos',                  local: false, resultado: { gf: 2, gc: 2 } },
    { id: 'p3', jornada: 3, rival: 'Atlético San Juan',   fecha: dia(-7),  hora: '08:00', cancha: 'Deportivo Municipal, Cancha 1',    local: true,  resultado: { gf: 0, gc: 1 } },
    { id: 'p4', jornada: 4, rival: 'Unión Juvenil',       fecha: dia(3),   hora: '10:00', cancha: 'Unidad Deportiva Norte, Cancha 2', local: false, resultado: null },
    { id: 'p5', jornada: 5, rival: 'Tigres del Centro',   fecha: dia(10),  hora: '09:00', cancha: 'Campo Los Pinos',                  local: true,  resultado: null },
    { id: 'p6', jornada: 6, rival: 'Club Estrella',       fecha: dia(17),  hora: '12:00', cancha: 'Deportivo Municipal, Cancha 3',    local: false, resultado: null }
  ];

  const nombres = [
    ['Carlos Méndez', 1, 'POR'], ['Luis Ramírez', 4, 'DEF'], ['Jorge Hernández', 5, 'DEF'],
    ['Miguel Torres', 2, 'DEF'], ['Andrés López', 3, 'DEF'], ['Diego Sánchez', 8, 'MED'],
    ['Ricardo Flores', 10, 'MED'], ['Fernando Cruz', 6, 'MED'], ['Pablo Morales', 7, 'MED'],
    ['Iván Castillo', 9, 'DEL'], ['Óscar Vargas', 11, 'DEL'], ['Raúl Jiménez', 14, 'DEL'],
    ['Héctor Ruiz', 12, 'POR'], ['Sergio Navarro', 15, 'DEF']
  ];
  const estados = ['asiste', 'asiste', 'duda', 'asiste', 'no', 'asiste', 'asiste', null, 'asiste', 'duda', 'asiste', null, 'no', 'asiste'];
  const abonosInscripcion = [1200, 600, 1200, 0, 1200, 300, 1200, 1200, 0, 800, 1200, 500, 1200, 0];

  const jugadores = nombres.map(([nombre, numero, posicion], i) => ({
    id: 'j' + (i + 1),
    nombre, numero, posicion,
    asistencia: estados[i],
    pagos: {
      inscripcion: abonosInscripcion[i],
      // arbitraje: abonado por jornada (id de partido -> monto)
      arbitraje: { p1: 150, p2: i % 3 === 0 ? 0 : 150, p3: i % 4 === 0 ? 50 : 150 }
    }
  }));

  const tabla = [
    { equipo: 'Atlético San Juan',  pj: 3, pg: 3, pe: 0, pp: 0, gf: 7, gc: 1 },
    { equipo: 'Mi Equipo',          pj: 3, pg: 1, pe: 1, pp: 1, gf: 5, gc: 4, propio: true },
    { equipo: 'Real Barrio FC',     pj: 3, pg: 1, pe: 1, pp: 1, gf: 4, gc: 4 },
    { equipo: 'Unión Juvenil',      pj: 3, pg: 1, pe: 1, pp: 1, gf: 3, gc: 3 },
    { equipo: 'Tigres del Centro',  pj: 3, pg: 1, pe: 0, pp: 2, gf: 4, gc: 5 },
    { equipo: 'Deportivo Halcones', pj: 3, pg: 0, pe: 1, pp: 2, gf: 2, gc: 6 }
  ];

  window.MOCK_DATA = {
    config: { equipo: 'Mi Equipo', inscripcion: 1200, arbitraje: 150 },
    jugadores, partidos, tabla
  };
})();
