import type { RosaryMysteryKey } from './rosary';

export type RosaryScene = { animation: number; still: number };
export type RosaryScenes = readonly [RosaryScene, RosaryScene, RosaryScene, RosaryScene, RosaryScene];

export const rosaryScenes: Partial<Record<RosaryMysteryKey, RosaryScenes>> = {
  sorrowful: [
    {
      animation: require('../../assets/rosary/01-agonia-no-horto.webp'),
      still: require('../../assets/rosary/01-agonia-no-horto.png'),
    },
    {
      animation: require('../../assets/rosary/02-flagelacao-de-jesus.webp'),
      still: require('../../assets/rosary/02-flagelacao-de-jesus.png'),
    },
    {
      animation: require('../../assets/rosary/03-coroacao-de-espinhos.webp'),
      still: require('../../assets/rosary/03-coroacao-de-espinhos.png'),
    },
    {
      animation: require('../../assets/rosary/04-jesus-carrega-a-cruz.webp'),
      still: require('../../assets/rosary/04-jesus-carrega-a-cruz.png'),
    },
    {
      animation: require('../../assets/rosary/05-crucificacao.webp'),
      still: require('../../assets/rosary/05-crucificacao.png'),
    },
  ],
  joyful: [
    {
      animation: require('../../assets/rosary/01-gozoso-anunciacao-a-maria.webp'),
      still: require('../../assets/rosary/01-gozoso-anunciacao-a-maria.png'),
    },
    {
      animation: require('../../assets/rosary/02-gozoso-visitacao-a-santa-isabel.webp'),
      still: require('../../assets/rosary/02-gozoso-visitacao-a-santa-isabel.png'),
    },
    {
      animation: require('../../assets/rosary/03-gozoso-nascimento-de-jesus.webp'),
      still: require('../../assets/rosary/03-gozoso-nascimento-de-jesus.png'),
    },
    {
      animation: require('../../assets/rosary/04-gozoso-apresentacao-de-jesus-no-templo.webp'),
      still: require('../../assets/rosary/04-gozoso-apresentacao-de-jesus-no-templo.png'),
    },
    {
      animation: require('../../assets/rosary/05-gozoso-encontro-de-jesus-no-templo.webp'),
      still: require('../../assets/rosary/05-gozoso-encontro-de-jesus-no-templo.png'),
    },
  ],
};
