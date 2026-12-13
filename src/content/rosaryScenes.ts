import type { RosaryMysteryKey } from './rosary';

export type RosaryScene = { animation: number; still: number };
export type RosaryScenes = readonly [RosaryScene, RosaryScene, RosaryScene, RosaryScene, RosaryScene];

export const rosaryScenes: Record<RosaryMysteryKey, RosaryScenes> = {
  sorrowful: [
    {
      animation: require('../../assets/rosary/01-agonia-no-horto.webp'),
      still: require('../../assets/rosary/01-agonia-no-horto-static.png'),
    },
    {
      animation: require('../../assets/rosary/02-flagelacao-de-jesus.webp'),
      still: require('../../assets/rosary/02-flagelacao-de-jesus-static.png'),
    },
    {
      animation: require('../../assets/rosary/03-coroacao-de-espinhos.webp'),
      still: require('../../assets/rosary/03-coroacao-de-espinhos-static.png'),
    },
    {
      animation: require('../../assets/rosary/04-jesus-carrega-a-cruz.webp'),
      still: require('../../assets/rosary/04-jesus-carrega-a-cruz-static.png'),
    },
    {
      animation: require('../../assets/rosary/05-crucificacao.webp'),
      still: require('../../assets/rosary/05-crucificacao-static.png'),
    },
  ],
  joyful: [
    {
      animation: require('../../assets/rosary/01-gozoso-anunciacao-a-maria.webp'),
      still: require('../../assets/rosary/01-gozoso-anunciacao-a-maria-static.png'),
    },
    {
      animation: require('../../assets/rosary/02-gozoso-visitacao-a-santa-isabel.webp'),
      still: require('../../assets/rosary/02-gozoso-visitacao-a-santa-isabel-static.png'),
    },
    {
      animation: require('../../assets/rosary/03-gozoso-nascimento-de-jesus.webp'),
      still: require('../../assets/rosary/03-gozoso-nascimento-de-jesus-static.png'),
    },
    {
      animation: require('../../assets/rosary/04-gozoso-apresentacao-de-jesus-no-templo.webp'),
      still: require('../../assets/rosary/04-gozoso-apresentacao-de-jesus-no-templo-static.png'),
    },
    {
      animation: require('../../assets/rosary/05-gozoso-encontro-de-jesus-no-templo.webp'),
      still: require('../../assets/rosary/05-gozoso-encontro-de-jesus-no-templo-static.png'),
    },
  ],
  luminous: [
    {
      animation: require('../../assets/rosary/01-luminoso-batismo-de-jesus-no-jordao.webp'),
      still: require('../../assets/rosary/01-luminoso-batismo-de-jesus-no-jordao-static.png'),
    },
    {
      animation: require('../../assets/rosary/02-luminoso-bodas-de-cana.webp'),
      still: require('../../assets/rosary/02-luminoso-bodas-de-cana-static.png'),
    },
    {
      animation: require('../../assets/rosary/03-luminoso-anuncio-do-reino.webp'),
      still: require('../../assets/rosary/03-luminoso-anuncio-do-reino-static.png'),
    },
    {
      animation: require('../../assets/rosary/04-luminoso-transfiguracao.webp'),
      still: require('../../assets/rosary/04-luminoso-transfiguracao-static.png'),
    },
    {
      animation: require('../../assets/rosary/05-luminoso-instituicao-da-eucaristia.webp'),
      still: require('../../assets/rosary/05-luminoso-instituicao-da-eucaristia-static.png'),
    },
  ],
  glorious: [
    {
      animation: require('../../assets/rosary/01-glorioso-ressurreicao-de-jesus.webp'),
      still: require('../../assets/rosary/01-glorioso-ressurreicao-de-jesus-static.png'),
    },
    {
      animation: require('../../assets/rosary/02-glorioso-ascensao-de-jesus.webp'),
      still: require('../../assets/rosary/02-glorioso-ascensao-de-jesus-static.png'),
    },
    {
      animation: require('../../assets/rosary/03-glorioso-vinda-do-espirito-santo.webp'),
      still: require('../../assets/rosary/03-glorioso-vinda-do-espirito-santo-static.png'),
    },
    {
      animation: require('../../assets/rosary/04-glorioso-assuncao-de-maria.webp'),
      still: require('../../assets/rosary/04-glorioso-assuncao-de-maria-static.png'),
    },
    {
      animation: require('../../assets/rosary/05-glorioso-coroacao-de-maria.webp'),
      still: require('../../assets/rosary/05-glorioso-coroacao-de-maria-static.png'),
    },
  ],
};
