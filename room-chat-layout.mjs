export function roomChatLayout(roomHeight, chatBottom, noticeHeight, commentHeight, maxChatHeight=Infinity, {video=false,minimumNoticeTop=0}={}) {
  const cutoff=roomHeight/2;
  const noticeTop=Math.max(roomHeight*(video ? 0.57 : 0.52),minimumNoticeTop);
  const noticeBottom=noticeTop+noticeHeight;
  const chatHeight=Math.max(0,Math.min(maxChatHeight,chatBottom-cutoff));
  const lift=Math.max(0,Math.min(noticeBottom,noticeBottom-chatBottom+commentHeight));
  return {cutoff,chatHeight,noticeTop,lift:commentHeight>0&&noticeHeight>0?lift:0,noticeGone:commentHeight>0&&noticeHeight>0&&lift>=noticeBottom};
}
