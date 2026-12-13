import { validatePluginDescriptor } from 'arcanai';
/** A deterministic reference integration. It is not a real model or a quality benchmark. */
export function referencePlugin() {
 return {
  id:'example/reference',
  descriptor:validatePluginDescriptor({schemaVersion:'1',features:{text:'supported',textOutput:'supported',streaming:'supported',reasoning:'unsupported',toolCalls:'unsupported',cancellation:'supported'},samplingControls:['maxTokens']}),
  async *stream(request,context) {
   if(context.signal.aborted)return;
   for(const message of request.messages)if(message.role==='tool'||message.toolCalls?.length)throw Object.assign(new Error('Native tools unsupported'),{code:'UNSUPPORTED_CAPABILITY'});
   for(const text of ['hello ','world']) {
    if(context.signal.aborted)return;
    yield {type:'text-delta',text};
   }
   yield {type:'completed',finishReason:'stop'};
  }
 };
}
