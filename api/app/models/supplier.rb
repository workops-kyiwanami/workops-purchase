# 仕入先の名簿。仕入先はログインしない。
class Supplier < ApplicationRecord
  REGISTRATION_NUMBER = /\AT\d{13}\z/

  has_many :purchase_orders, dependent: :restrict_with_error

  validates :name, presence: true, length: { maximum: 100 }, uniqueness: { scope: :company_id }
  validates :registration_number, format: { with: REGISTRATION_NUMBER, message: "は T と13桁の数字で入力してください" },
                                  allow_blank: true

  scope :active, -> { where(is_active: true) }
end
