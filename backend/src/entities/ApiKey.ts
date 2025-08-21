import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { Tenant } from './Tenant';

@Entity('api_keys')
export class ApiKey {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Tenant, tenant => tenant.apiKeys, { onDelete: 'CASCADE' })
  tenant!: Tenant;

  @Column({ unique: true })
  key_id!: string;

  @Column()
  key_hash!: string;

  @Column({ nullable: true })
  name?: string;

  @Column('text', { array: true, nullable: true })
  scopes?: string[];

  @Column({ type: 'timestamptz', nullable: true })
  revoked_at?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
