import React from 'react';
import {StyleSheet,View} from 'react-native';
import {Text} from './ControlSurface';
import {colorForSeat} from './RaceBoards';
import {ui} from './interface-language.mjs';
import {tableMicPositions} from './room-game-seats.mjs';

export default function RoomGameLayout({game, players, people, looks, viewerSeat, running, renderSeat, children}) {
  const positions = tableMicPositions(game.count, viewerSeat);
  const byPosition = new Map(positions.map((position, index) => [position, index]));

  function seat(position) {
    const index = byPosition.get(position);
    if (index === undefined) return null;
    const person = people.find(row => row.uid === players[index]);
    const frame = looks.find(look => look.uid === person?.uid && look.item === 'frame');
    const current = running && game.turn === index;
    const color = frame?.color || (game.kind === 'pool' ? '#77bca7' : colorForSeat(game, index));
    const secured = running && game.kind !== 'pool'
      ? game.pieces[index].filter(piece => game.kind === 'jackaroo' ? piece >= 64 : piece === 56).length
      : null;
    return <View testID={'table-mic-' + position} style={[styles.seat, {borderColor:color}, current && styles.turn]}>
      {person ? renderSeat(person, {secured}) : <Text accessibilityLabel={ui('مقعد فارغ')}>🎙</Text>}
    </View>;
  }

  return <View testID={'room-' + game.kind + '-table'} style={styles.grid}>
    {seat('top')}
    <View style={styles.middle}>
      {game.count > 2 && <View style={styles.side}>{seat('left')}</View>}
      <View style={styles.board}>{children}</View>
      {game.count > 2 && <View style={styles.side}>{seat('right')}</View>}
    </View>
    {seat('bottom')}
  </View>;
}

const styles = StyleSheet.create({
  grid:{direction:'ltr',flex:1,minHeight:0,gap:3,alignItems:'center'},
  middle:{flex:1,minHeight:0,alignSelf:'stretch',flexDirection:'row',alignItems:'center',gap:3},
  side:{width:'17%',minWidth:42,maxWidth:75,alignItems:'stretch'},
  board:{flex:1,minWidth:0,minHeight:0,alignSelf:'stretch',justifyContent:'center'},
  seat:{alignItems:'center',justifyContent:'center',minHeight:24,maxWidth:86,overflow:'hidden',paddingHorizontal:3,paddingVertical:2,
    backgroundColor:'#172b3a',borderWidth:1,borderRadius:9},
  turn:{backgroundColor:'#594526',borderWidth:2},
});
