<?php
global $runnerTableSettings;
$runnerTableSettings['concierge_qa_logs'] = array(
	'name' => 'concierge_qa_logs',
	'shortName' => 'concierge_qa_logs',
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
	'afterEditDetails' => 'concierge_qa_logs',
	'afterAddDetail' => 'concierge_qa_logs',
	'detailsBadgeColor' => 'b22222',
	'sql' => 'SELECT
	id,
	feature_id,
	user_question,
	ai_answer,
	mermaid_code,
	reference_url,
	edition_filter,
	status,
	created_at
FROM
	concierge_qa_logs',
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
			'tableName' => 'concierge_qa_logs' 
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
			'tableName' => 'concierge_qa_logs' 
		),
		'user_question' => array(
			'name' => 'user_question',
			'goodName' => 'user_question',
			'strField' => 'user_question',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'user_question',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'ai_answer' => array(
			'name' => 'ai_answer',
			'goodName' => 'ai_answer',
			'strField' => 'ai_answer',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'ai_answer',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'mermaid_code' => array(
			'name' => 'mermaid_code',
			'goodName' => 'mermaid_code',
			'strField' => 'mermaid_code',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'mermaid_code',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'reference_url' => array(
			'name' => 'reference_url',
			'goodName' => 'reference_url',
			'strField' => 'reference_url',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'reference_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'edition_filter' => array(
			'name' => 'edition_filter',
			'goodName' => 'edition_filter',
			'strField' => 'edition_filter',
			'index' => 7,
			'type' => 202,
			'sqlExpression' => 'edition_filter',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'status' => array(
			'name' => 'status',
			'goodName' => 'status',
			'strField' => 'status',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'status',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		),
		'created_at' => array(
			'name' => 'created_at',
			'goodName' => 'created_at',
			'strField' => 'created_at',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'created_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'concierge_qa_logs' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	id,
	feature_id,
	user_question,
	ai_answer,
	mermaid_code,
	reference_url,
	edition_filter,
	status,
	created_at
FROM
	concierge_qa_logs',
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
					'table' => 'concierge_qa_logs',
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
					'table' => 'concierge_qa_logs',
					'name' => 'feature_id' 
				),
				'encrypted' => false,
				'columnName' => 'feature_id' 
			),
			array(
				'sql' => 'user_question',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'user_question' 
				),
				'encrypted' => false,
				'columnName' => 'user_question' 
			),
			array(
				'sql' => 'ai_answer',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'ai_answer' 
				),
				'encrypted' => false,
				'columnName' => 'ai_answer' 
			),
			array(
				'sql' => 'mermaid_code',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'mermaid_code' 
				),
				'encrypted' => false,
				'columnName' => 'mermaid_code' 
			),
			array(
				'sql' => 'reference_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'reference_url' 
				),
				'encrypted' => false,
				'columnName' => 'reference_url' 
			),
			array(
				'sql' => 'edition_filter',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'edition_filter' 
				),
				'encrypted' => false,
				'columnName' => 'edition_filter' 
			),
			array(
				'sql' => 'status',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'status' 
				),
				'encrypted' => false,
				'columnName' => 'status' 
			),
			array(
				'sql' => 'created_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'concierge_qa_logs',
					'name' => 'created_at' 
				),
				'encrypted' => false,
				'columnName' => 'created_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'concierge_qa_logs',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'concierge_qa_logs',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'id',
						'feature_id',
						'user_question',
						'ai_answer',
						'mermaid_code',
						'reference_url',
						'edition_filter',
						'status',
						'created_at' 
					),
					'name' => 'concierge_qa_logs' 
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
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'id,
	feature_id,
	user_question,
	ai_answer,
	mermaid_code,
	reference_url,
	edition_filter,
	status,
	created_at',
		'fromListSql' => 'FROM
	concierge_qa_logs',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'concierge_qa_logs',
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
			'user_question',
			'ai_answer',
			'mermaid_code',
			'reference_url',
			'edition_filter',
			'status',
			'created_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'id',
			'feature_id',
			'user_question',
			'ai_answer',
			'mermaid_code',
			'reference_url',
			'edition_filter',
			'status',
			'created_at' 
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
	$runnerTableLabels['concierge_qa_logs'] = array(
	'tableCaption' => 'Concierge Qa Logs',
	'fieldLabels' => array(
		'id' => 'Id',
		'feature_id' => 'Feature Id',
		'user_question' => 'User Question',
		'ai_answer' => 'Ai Answer',
		'mermaid_code' => 'Mermaid Code',
		'reference_url' => 'Reference Url',
		'edition_filter' => 'Edition Filter',
		'status' => 'Status',
		'created_at' => 'Created At' 
	),
	'fieldTooltips' => array(
		'id' => '',
		'feature_id' => '',
		'user_question' => '',
		'ai_answer' => '',
		'mermaid_code' => '',
		'reference_url' => '',
		'edition_filter' => '',
		'status' => '',
		'created_at' => '' 
	),
	'fieldPlaceholders' => array(
		'id' => '',
		'feature_id' => '',
		'user_question' => '',
		'ai_answer' => '',
		'mermaid_code' => '',
		'reference_url' => '',
		'edition_filter' => '',
		'status' => '',
		'created_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>