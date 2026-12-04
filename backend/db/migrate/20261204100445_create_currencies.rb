class CreateCurrencies < ActiveRecord::Migration[8.1]
  def change
    create_table :currencies do |t|
      t.string :code, null: false
      t.decimal :usd_rate, precision: 20, scale: 10, null: false
      t.date :rate_date, null: false

      t.timestamps
    end
    add_index :currencies, :code, unique: true
    add_check_constraint :currencies, "usd_rate > 0", name: "currencies_usd_rate_positive"
  end
end
