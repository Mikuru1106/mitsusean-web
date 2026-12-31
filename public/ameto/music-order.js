export const modes = {list:'列表循环',shuffle:'随机播放',one:'单曲循环'}

// History and the remaining shuffled songs are scoped to a playback queue.
// Going back then forward retraces the same songs, even across a cycle boundary.
export function createOrder(random=Math.random){
  let history=[],forward=[],remaining=[],firstRound=true
  function reset(){
    history=[]
    forward=[]
    remaining=[]
    firstRound=true
  }
  function step(queue,current,mode,direction,ended=false){
    if(ended&&mode==='one')return current
    const count=queue.length
    if(count<2)return queue[0]
    if(mode!=='shuffle'){
      return queue[(queue.indexOf(current)+direction+count)%count]
    }
    if(direction<0&&history.length){
      forward.push(current)
      return history.pop()
    }
    if(direction>0&&forward.length){
      history.push(current)
      return forward.pop()
    }
    if(!remaining.length){
      remaining=firstRound?queue.filter(song=>song!==current):queue.slice()
      firstRound=false
      for(let i=remaining.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[remaining[i],remaining[j]]=[remaining[j],remaining[i]]
      }
      if(remaining.at(-1)===current)remaining.push(remaining.shift())
    }
    const stack=direction<0?forward:history
    stack.push(current)
    if(stack.length>2*count)stack.shift()
    return remaining.pop()
  }
  return {reset,step}
}
