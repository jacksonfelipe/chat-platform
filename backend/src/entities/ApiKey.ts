import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { Tenant } from './Tenant';

@Entity('api_keys')
export class ApiKey {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Tenant, tenant => tenant.apiKeys, { onDelete: 'CASCADE' })
  tenant!: Tenant;

  @Column({ unique: true })
  key!: string;

  @Column({ nullable: true })
  name?: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
