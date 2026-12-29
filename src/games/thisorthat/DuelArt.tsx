import './duel-ballot.css';

// Art follows the displayed word, even if the host and the TV use different languages.
const motifs = [
  'hund dog chien perro hond cane pies cachorro kopek كلب',
  'katze cat chat gato kat gatto kot kedi قطة قط',
  'pizza بيتزا', 'burger hamburger hamburguesa hamburguer برغر',
  'kaffee coffee cafe caffe koffie kawa kahve قهوة', 'tee tea te the thee herbata cha cay شاي',
  'strand beach plage playa spiaggia plaza praia plaj شاطئ',
  'berge mountains montagne montagna montana montanas bergen gory montanha montanhas daglar جبال',
  'sommer summer ete verano estate zomer lato verao yaz صيف',
  'winter hiver invierno inverno zima kis شتاء',
];
const art = new Map(motifs.flatMap((words, index) => words.split(' ').map(word => [word, index] as const)));

export function DuelArt({ side, option }: { side: 'A' | 'B'; option: string }) {
  const word = option.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
  const index = art.get(word) ?? (side === 'A' ? 10 : 11);
  return <span aria-hidden="true" className="duel-art" data-motif={index}
    style={{ backgroundPosition: `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 50}%` }} />;
}
