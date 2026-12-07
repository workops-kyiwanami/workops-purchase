class ApplicationRecord < ActiveRecord::Base
  primary_abstract_class

  # 会社の境界。購買の表はどれも company_id を持ち、検索は必ず会社で絞る。
  scope :of_company, ->(company_id) { where(company_id: company_id) }
end
