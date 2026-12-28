window.CONFIG = {
  model: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/ToyCar/glTF-Binary/ToyCar.glb',
  hotspots: './data/hotspots.json',
  fuel: './data/fuel.csv',
  camera: {
    initial: '0deg 75deg 105%',
    minOrbit: 'auto 65deg 60%',
    maxOrbit: 'auto 88deg 150%',
    decay: 150
  },
  // История обслуживания. Заголовок (дата, пробег) + контент (Markdown/HTML).
  service: [
    {
      title: '2024-03-15 · 45 000 км',
      content:
        '## Замена масла\n\n' +
        '- Масло Mobil 1 5W-30 — 4.5 л\n' +
        '- Фильтр MANN W 712/75\n' +
        '- Проверка уровней\n\n' +
        '![](./assets/images/oil-change.jpg)\n\n' +
        'Работы выполнены в сервисе «АвтоПлюс».'
    },
    {
      title: '2024-01-20 · 42 000 км',
      content:
        '## Замена тормозных колодок\n\n' +
        'Передние и задние колодки, замена тормозной жидкости.\n\n' +
        '![](./assets/images/brakes.jpg)'
    }
  ]
};