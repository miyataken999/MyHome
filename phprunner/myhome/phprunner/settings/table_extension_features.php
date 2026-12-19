<?php
global $runnerTableSettings;
$runnerTableSettings['extension_features'] = array(
	'name' => 'extension_features',
	'shortName' => 'extension_features',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'extension_features',
	'afterAddDetail' => 'extension_features',
	'detailsBadgeColor' => 'b22222',
	'sql' => 'SELECT
	id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	description,
	ui_entry,
	tech_stack,
	doc_url,
	mermaid_sample,
	is_active,
	updated_at
FROM
	extension_features',
	'keyFields' => array( 
		'id' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'id' => array(
			'name' => 'id',
			'goodName' => 'id',
			'strField' => 'id',
			'index' => 1,
			'type' => 3,
			'autoinc' => true,
			'sqlExpression' => 'id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'feature_id' => array(
			'name' => 'feature_id',
			'goodName' => 'feature_id',
			'strField' => 'feature_id',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'feature_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'major_category' => array(
			'name' => 'major_category',
			'goodName' => 'major_category',
			'strField' => 'major_category',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'major_category',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'minor_category' => array(
			'name' => 'minor_category',
			'goodName' => 'minor_category',
			'strField' => 'minor_category',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'minor_category',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'feature_name' => array(
			'name' => 'feature_name',
			'goodName' => 'feature_name',
			'strField' => 'feature_name',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'feature_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'edition' => array(
			'name' => 'edition',
			'goodName' => 'edition',
			'strField' => 'edition',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'edition',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'description' => array(
			'name' => 'description',
			'goodName' => 'description',
			'strField' => 'description',
			'index' => 7,
			'type' => 202,
			'sqlExpression' => 'description',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'ui_entry' => array(
			'name' => 'ui_entry',
			'goodName' => 'ui_entry',
			'strField' => 'ui_entry',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'ui_entry',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'tech_stack' => array(
			'name' => 'tech_stack',
			'goodName' => 'tech_stack',
			'strField' => 'tech_stack',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'tech_stack',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'doc_url' => array(
			'name' => 'doc_url',
			'goodName' => 'doc_url',
			'strField' => 'doc_url',
			'index' => 10,
			'type' => 202,
			'sqlExpression' => 'doc_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'mermaid_sample' => array(
			'name' => 'mermaid_sample',
			'goodName' => 'mermaid_sample',
			'strField' => 'mermaid_sample',
			'index' => 11,
			'type' => 202,
			'sqlExpression' => 'mermaid_sample',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'is_active' => array(
			'name' => 'is_active',
			'goodName' => 'is_active',
			'strField' => 'is_active',
			'index' => 12,
			'type' => 3,
			'sqlExpression' => 'is_active',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		),
		'updated_at' => array(
			'name' => 'updated_at',
			'goodName' => 'updated_at',
			'strField' => 'updated_at',
			'index' => 13,
			'type' => 202,
			'sqlExpression' => 'updated_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'extension_features' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	description,
	ui_entry,
	tech_stack,
	doc_url,
	mermaid_sample,
	is_active,
	updated_at
FROM
	extension_features',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'id' 
				),
				'encrypted' => false,
				'columnName' => 'id' 
			),
			array(
				'sql' => 'feature_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'feature_id' 
				),
				'encrypted' => false,
				'columnName' => 'feature_id' 
			),
			array(
				'sql' => 'major_category',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'major_category' 
				),
				'encrypted' => false,
				'columnName' => 'major_category' 
			),
			array(
				'sql' => 'minor_category',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'minor_category' 
				),
				'encrypted' => false,
				'columnName' => 'minor_category' 
			),
			array(
				'sql' => 'feature_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'feature_name' 
				),
				'encrypted' => false,
				'columnName' => 'feature_name' 
			),
			array(
				'sql' => 'edition',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'edition' 
				),
				'encrypted' => false,
				'columnName' => 'edition' 
			),
			array(
				'sql' => 'description',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'description' 
				),
				'encrypted' => false,
				'columnName' => 'description' 
			),
			array(
				'sql' => 'ui_entry',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'ui_entry' 
				),
				'encrypted' => false,
				'columnName' => 'ui_entry' 
			),
			array(
				'sql' => 'tech_stack',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'tech_stack' 
				),
				'encrypted' => false,
				'columnName' => 'tech_stack' 
			),
			array(
				'sql' => 'doc_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'doc_url' 
				),
				'encrypted' => false,
				'columnName' => 'doc_url' 
			),
			array(
				'sql' => 'mermaid_sample',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'mermaid_sample' 
				),
				'encrypted' => false,
				'columnName' => 'mermaid_sample' 
			),
			array(
				'sql' => 'is_active',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'is_active' 
				),
				'encrypted' => false,
				'columnName' => 'is_active' 
			),
			array(
				'sql' => 'updated_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'extension_features',
					'name' => 'updated_at' 
				),
				'encrypted' => false,
				'columnName' => 'updated_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'extension_features',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'extension_features',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'id',
						'feature_id',
						'major_category',
						'minor_category',
						'feature_name',
						'edition',
						'description',
						'ui_entry',
						'tech_stack',
						'doc_url',
						'mermaid_sample',
						'is_active',
						'updated_at' 
					),
					'name' => 'extension_features' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 8,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 9,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 10,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 11,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 12,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'id,
	feature_id,
	major_category,
	minor_category,
	feature_name,
	edition,
	description,
	ui_entry,
	tech_stack,
	doc_url,
	mermaid_sample,
	is_active,
	updated_at',
		'fromListSql' => 'FROM
	extension_features',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'extension_features',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'id',
			'feature_id',
			'major_category',
			'minor_category',
			'feature_name',
			'edition',
			'description',
			'ui_entry',
			'tech_stack',
			'doc_url',
			'mermaid_sample',
			'is_active',
			'updated_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'id',
			'feature_id',
			'major_category',
			'minor_category',
			'feature_name',
			'edition',
			'description',
			'ui_entry',
			'tech_stack',
			'doc_url',
			'mermaid_sample',
			'is_active',
			'updated_at' 
		) 
	),
	'connId' => 'conn1',
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['extension_features'] = array(
	'tableCaption' => 'Extension Features',
	'fieldLabels' => array(
		'id' => 'Id',
		'feature_id' => 'Feature Id',
		'major_category' => 'Major Category',
		'minor_category' => 'Minor Category',
		'feature_name' => 'Feature Name',
		'edition' => 'Edition',
		'description' => 'Description',
		'ui_entry' => 'Ui Entry',
		'tech_stack' => 'Tech Stack',
		'doc_url' => 'Doc Url',
		'mermaid_sample' => 'Mermaid Sample',
		'is_active' => 'Is Active',
		'updated_at' => 'Updated At' 
	),
	'fieldTooltips' => array(
		'id' => '',
		'feature_id' => '',
		'major_category' => '',
		'minor_category' => '',
		'feature_name' => '',
		'edition' => '',
		'description' => '',
		'ui_entry' => '',
		'tech_stack' => '',
		'doc_url' => '',
		'mermaid_sample' => '',
		'is_active' => '',
		'updated_at' => '' 
	),
	'fieldPlaceholders' => array(
		'id' => '',
		'feature_id' => '',
		'major_category' => '',
		'minor_category' => '',
		'feature_name' => '',
		'edition' => '',
		'description' => '',
		'ui_entry' => '',
		'tech_stack' => '',
		'doc_url' => '',
		'mermaid_sample' => '',
		'is_active' => '',
		'updated_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>