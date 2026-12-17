'use server'
import {publish} from '../../forms/server'
import type {Doc} from '../../forms/model'
export async function saveTemplate(doc:Doc){return publish(doc)}
