import type {Need} from '../../domain/projection'

export function needName({label,detail,installment}:Pick<Need,'label'|'detail'|'installment'>){
  if(installment===undefined)return label
  const title=label===detail?label:label+' · '+detail
  return title+' · Cicilan '+installment
}
