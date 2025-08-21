import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Tenant } from './Tenant';

@Entity('subscriptions')
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  tenant!: Tenant;

  @Column()
  provider!: string;

  @Column({ nullable: true })
  provider_subscription_id?: string;

  @Column({ type: 'text', nullable: true })
  status?: string;

  @Column({ type: 'timestamptz', nullable: true })
  current_period_end?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  trial_end?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  updated_at?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
