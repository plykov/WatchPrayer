/**
 * Built-in prayer library.
 *
 * Each prayer:
 *   id       unique string (built-ins are prefixed "b:")
 *   title    display name
 *   category grouping label shown in the list
 *   lines    the prayer split into narration units. The player paces,
 *            highlights and (optionally) voices one line at a time,
 *            so split lines where a reader would naturally breathe.
 *   audio    optional file name under resources/rawfile/audio/ with a
 *            recorded narration. When present and audio narration is
 *            enabled, the player plays it instead of silent pacing.
 */
export const BUILT_IN_PRAYERS = [
  {
    id: 'b:lords-prayer',
    title: "The Lord's Prayer",
    category: 'Christian',
    lines: [
      'Our Father, who art in heaven,',
      'hallowed be thy name;',
      'thy kingdom come;',
      'thy will be done on earth as it is in heaven.',
      'Give us this day our daily bread;',
      'and forgive us our trespasses,',
      'as we forgive those who trespass against us;',
      'and lead us not into temptation,',
      'but deliver us from evil.',
      'For thine is the kingdom, the power and the glory,',
      'for ever and ever. Amen.'
    ]
  },
  {
    id: 'b:hail-mary',
    title: 'Hail Mary',
    category: 'Christian',
    lines: [
      'Hail Mary, full of grace,',
      'the Lord is with thee.',
      'Blessed art thou amongst women,',
      'and blessed is the fruit of thy womb, Jesus.',
      'Holy Mary, Mother of God,',
      'pray for us sinners,',
      'now and at the hour of our death. Amen.'
    ]
  },
  {
    id: 'b:psalm-23',
    title: 'Psalm 23',
    category: 'Christian',
    lines: [
      'The Lord is my shepherd; I shall not want.',
      'He maketh me to lie down in green pastures:',
      'he leadeth me beside the still waters.',
      'He restoreth my soul:',
      'he leadeth me in the paths of righteousness for his name’s sake.',
      'Yea, though I walk through the valley of the shadow of death,',
      'I will fear no evil: for thou art with me;',
      'thy rod and thy staff they comfort me.',
      'Thou preparest a table before me in the presence of mine enemies:',
      'thou anointest my head with oil; my cup runneth over.',
      'Surely goodness and mercy shall follow me all the days of my life:',
      'and I will dwell in the house of the Lord for ever.'
    ]
  },
  {
    id: 'b:glory-be',
    title: 'Glory Be',
    category: 'Christian',
    lines: [
      'Glory be to the Father,',
      'and to the Son,',
      'and to the Holy Spirit.',
      'As it was in the beginning,',
      'is now, and ever shall be,',
      'world without end. Amen.'
    ]
  },
  {
    id: 'b:serenity',
    title: 'Serenity Prayer',
    category: 'Reflection',
    lines: [
      'God, grant me the serenity',
      'to accept the things I cannot change,',
      'courage to change the things I can,',
      'and wisdom to know the difference.'
    ]
  },
  {
    id: 'b:st-francis',
    title: 'Prayer of St. Francis',
    category: 'Christian',
    lines: [
      'Lord, make me an instrument of your peace.',
      'Where there is hatred, let me sow love;',
      'where there is injury, pardon;',
      'where there is doubt, faith;',
      'where there is despair, hope;',
      'where there is darkness, light;',
      'and where there is sadness, joy.',
      'O Divine Master, grant that I may not so much seek',
      'to be consoled as to console,',
      'to be understood as to understand,',
      'to be loved as to love.',
      'For it is in giving that we receive,',
      'it is in pardoning that we are pardoned,',
      'and it is in dying that we are born to eternal life. Amen.'
    ]
  },
  {
    id: 'b:morning-offering',
    title: 'Morning Offering',
    category: 'Daily',
    lines: [
      'O my God, I offer you this day',
      'all my thoughts, words, and actions.',
      'Bless them, and bless all whom I meet.',
      'Keep me in your grace from morning until night. Amen.'
    ]
  },
  {
    id: 'b:evening-thanks',
    title: 'Evening Thanksgiving',
    category: 'Daily',
    lines: [
      'Lord, as this day ends, I thank you',
      'for every gift it carried,',
      'for the people who walked with me,',
      'and for your patience with my failings.',
      'Watch over me and those I love through the night. Amen.'
    ]
  }
];

/**
 * Look up any prayer (built-in or custom) by id.
 * customList is the array returned by store.getCustomPrayers().
 */
export function findPrayer(id, customList) {
  var i;
  for (i = 0; i < BUILT_IN_PRAYERS.length; i++) {
    if (BUILT_IN_PRAYERS[i].id === id) {
      return BUILT_IN_PRAYERS[i];
    }
  }
  var list = customList || [];
  for (i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      return list[i];
    }
  }
  return null;
}
