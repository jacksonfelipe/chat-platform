import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { ApiKey } from './ApiKey';
import { Plan } from './Plan';
import { User } from './User';

@Entity('tenants')
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true })
  owner_id?: string | null;

  @Column({ nullable: true })
  name!: string;

  @Column({ nullable: true })
  company_name?: string;

  @Column({ type: 'text', default: 'pending' })
  status!: string;

  @Column({ type: 'uuid', nullable: true })
  plan_id?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  activated_at?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at?: Date | null;

  @Column({ type: 'boolean', default: false })
  lifetime!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @OneToMany(() => ApiKey, key => key.tenant)
  apiKeys?: ApiKey[];
}
