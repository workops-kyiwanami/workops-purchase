# 購買の表。どの表も company_id で会社ごとに行を分ける。
class CreatePurchaseTables < ActiveRecord::Migration[8.1]
  def change
    # WorkOps を正とする利用者の写し。ログインのたびに取り直す。
    create_table :users do |t|
      t.bigint :company_id, null: false
      t.string :cognito_sub, null: false, limit: 36
      t.string :name, null: false
      t.string :email, null: false
      t.json :permission_set_codes, null: false
      t.datetime :synced_at, null: false
      t.timestamps
      t.index :cognito_sub, unique: true
    end

    create_table :suppliers do |t|
      t.bigint :company_id, null: false
      t.string :name, null: false, limit: 100
      t.string :registration_number, limit: 14
      t.boolean :is_active, null: false, default: true
      t.timestamps
      t.index [ :company_id, :name ], unique: true
    end

    # WorkOps で承認された、購買手配ありの申請。
    create_table :arrangement_requests do |t|
      t.bigint :company_id, null: false
      t.bigint :request_id, null: false
      t.string :title, null: false
      t.text :content
      t.string :requester_name, null: false
      t.string :request_type_name, null: false
      t.datetime :approved_at
      t.string :related_asset_code
      t.string :related_asset_name
      t.string :purchase_status, null: false, default: "AWAITING_ARRANGEMENT"
      t.timestamps
      t.index [ :company_id, :request_id ], unique: true
    end

    create_table :purchase_orders do |t|
      t.bigint :company_id, null: false
      t.references :supplier, null: false, foreign_key: true
      t.string :status, null: false, default: "draft"
      t.integer :version, null: false, default: 1
      t.bigint :quote_amount
      t.datetime :ordered_at
      t.datetime :completed_at
      t.datetime :cancelled_at
      t.timestamps
      t.index [ :company_id, :status ]
    end

    create_table :purchase_order_lines do |t|
      t.bigint :company_id, null: false
      t.references :purchase_order, null: false, foreign_key: true
      t.references :arrangement_request, null: false, foreign_key: true
      t.string :item_name, null: false, limit: 100
      t.integer :quantity, null: false
      t.bigint :unit_price, null: false
      t.string :tax_category, null: false
      # 取消や納入完了で、もう入荷を待たない数量。
      t.integer :closed_quantity, null: false, default: 0
      t.timestamps
    end

    create_table :purchase_order_versions do |t|
      t.bigint :company_id, null: false
      t.references :purchase_order, null: false, foreign_key: true
      t.integer :version, null: false
      t.json :snapshot, null: false
      t.string :reason, null: false
      t.references :operator, null: false, foreign_key: { to_table: :users }
      t.datetime :created_at, null: false
      t.index [ :purchase_order_id, :version ], unique: true
    end

    # 入荷。逆記録は数量を負にした行で、元の入荷を reversal_of_id で指す。
    create_table :receipts do |t|
      t.bigint :company_id, null: false
      t.references :purchase_order_line, null: false, foreign_key: true
      t.integer :quantity, null: false
      t.date :received_on, null: false
      t.bigint :reversal_of_id
      t.string :reason
      t.references :operator, null: false, foreign_key: { to_table: :users }
      t.datetime :inspected_at
      t.bigint :workops_asset_intake_id
      t.datetime :created_at, null: false
      t.index :reversal_of_id, unique: true
    end
    add_foreign_key :receipts, :receipts, column: :reversal_of_id

    # 取消と納入完了の記録。版・入荷と同じく、操作者・日時・理由を持つ。
    create_table :purchase_order_events do |t|
      t.bigint :company_id, null: false
      t.references :purchase_order, null: false, foreign_key: true
      t.string :kind, null: false
      t.string :reason, null: false
      t.references :operator, null: false, foreign_key: { to_table: :users }
      t.datetime :created_at, null: false
    end
  end
end
