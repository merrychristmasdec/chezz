import type {Position} from './model.ts'

const quips={
  p:['That pawn has trust issues.', 'Another pawn with main character energy.', 'One small step. Zero backup.', 'Look at that little guy go.'],
  n:['The horse has entered the group chat.', 'Finally, someone who knows the L shape.', 'A very expensive way to move sideways.'],
  b:['A diagonal decision was made.', 'Bishop on a mission. Details unclear.', 'Taking the scenic route again.'],
  r:['The rook remembered it has a job.', 'Straight lines. Bold strategy.', 'The castle has wheels now.'],
  q:['Her Majesty will handle it. Again.', 'The queen is carrying this whole team.', 'Make way. Management just arrived.'],
  k:['The king went out for snacks.', 'Royal field trip. No permission slip.', 'Who let the VIP out?']
}
const gone={
  q:'The queen just rage-quit.',
  r:'A whole castle. Gone. In this economy?',
  b:'The bishop has gone off the grid.',
  n:'That horse has left the stable.',
  p:'Another unpaid intern bites the dust.'
}

// React to what already happened. Never suggest a reply or run analysis.
export function roast({history,ply,result}:Position) {
  const last=history.at(-1), prev=history.at(-2)
  if(result.startsWith('Draw'))return 'All that drama for a handshake.'
  if(result.endsWith('resignation'))return 'The white flag was the best move yet.'
  if(result.endsWith('on time'))return 'The clock understood the assignment.'
  if(result)return 'The king has left the chat.'
  if(!last)return 'Friendship temporarily suspended.'
  if(last.isEnPassant())return 'En passant. Yes, that’s actually legal.'
  if(last.promotion)return 'That pawn just got a promotion. Finally.'
  if(last.captured && last.to===prev?.to && !prev.captured && ['q','r','n','b'].includes(last.captured))
    return last.captured==='q'?'Free queen? In this economy?':'Gift wrapped. Even included delivery.'
  if(last.captured==='q')return gone.q
  if(last.san.endsWith('+'))return ply%2?'The king is having a bad day.':'Check yourself before you wreck yourself.'
  if(last.isKingsideCastle()||last.isQueensideCastle())return 'The king moved in with his bodyguard.'
  if(last.captured && last.captured!=='k')return gone[last.captured]
  if(last.piece==='q' && ply<9)return 'Sending the boss in on day one?'
  const lines=quips[last.piece]
  return lines[(Math.floor((ply-1)/2)+last.to.charCodeAt(0)-97)%lines.length]
}
