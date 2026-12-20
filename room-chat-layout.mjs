export function roomChatLayout(roomHeight, chatBottom, noticeHeight, commentHeight, maxChatHeight=Infinity) {
  const cutoff=roomHeight/2;
  const noticeTop=roomHeight*.52;
  const noticeBottom=noticeTop+noticeHeight;
  const chatHeight=Math.max(0,Math.min(maxChatHeight,chatBottom-cutoff));
  const lift=Math.max(0,Math.min(noticeBottom,noticeBottom-chatBottom+commentHeight));
  return {cutoff,chatHeight,lift:commentHeight>0&&noticeHeight>0?lift:0,noticeGone:commentHeight>0&&noticeHeight>0&&lift>=noticeBottom};
}
